"""Chronological baseline and scikit-learn model evaluation."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from .data import make_supervised_frame


@dataclass(frozen=True)
class Evaluation:
    target: str
    estimator: str
    train_target_periods: list[int]
    test_target_periods: list[int]
    train_rows: int
    test_rows: int
    model_mae: float
    model_rmse: float
    baseline_mae: float
    baseline_rmse: float
    model_beats_baseline_mae: bool
    permutation_importance_mae: dict[str, float]
    features: list[str]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def chronological_split(
    supervised: pd.DataFrame,
    *,
    test_periods: int = 1,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Split by target year; no target year can occur in both partitions."""
    if test_periods < 1:
        raise ValueError("test_periods doit être au moins égal à 1.")
    periods = sorted(int(value) for value in supervised["target_period"].unique())
    if len(periods) < test_periods + 2:
        raise ValueError(
            "Il faut au moins deux années cibles d’entraînement, plus les années de test."
        )
    first_test_period = periods[-test_periods]
    train = supervised.loc[supervised["target_period"] < first_test_period].copy()
    test = supervised.loc[supervised["target_period"] >= first_test_period].copy()
    if train.empty or test.empty:
        raise ValueError("Le découpage chronologique produit un ensemble vide.")
    if max(train["target_period"]) >= min(test["target_period"]):
        raise ValueError("Fuite temporelle détectée entre entraînement et test.")
    return train, test


def evaluate_chronologically(
    panel: pd.DataFrame,
    *,
    target_column: str,
    estimator: str = "random_forest",
    test_periods: int = 1,
    random_state: int = 42,
) -> Evaluation:
    supervised, available_features = make_supervised_frame(panel, target_column)
    train, test = chronological_split(supervised, test_periods=test_periods)
    features = [
        feature for feature in available_features
        if train[feature].notna().any()
    ]
    if not features:
        raise ValueError("Toutes les variables explicatives sont manquantes en entraînement.")

    model = _make_model(estimator, random_state)
    model.fit(train[features], train["target"])
    predictions = model.predict(test[features])
    baseline_predictions = np.full(
        len(test), float(train["target"].median()), dtype=float
    )
    model_mae = mean_absolute_error(test["target"], predictions)
    model_rmse = float(np.sqrt(mean_squared_error(test["target"], predictions)))
    baseline_mae = mean_absolute_error(test["target"], baseline_predictions)
    baseline_rmse = float(
        np.sqrt(mean_squared_error(test["target"], baseline_predictions))
    )

    importance = permutation_importance(
        model,
        test[features],
        test["target"],
        n_repeats=10,
        random_state=random_state,
        scoring="neg_mean_absolute_error",
    )
    importance_by_feature = {
        feature: float(value)
        for feature, value in sorted(
            zip(features, importance.importances_mean, strict=True),
            key=lambda item: item[1],
            reverse=True,
        )
    }

    return Evaluation(
        target=target_column,
        estimator=estimator,
        train_target_periods=sorted(int(value) for value in train["target_period"].unique()),
        test_target_periods=sorted(int(value) for value in test["target_period"].unique()),
        train_rows=len(train),
        test_rows=len(test),
        model_mae=float(model_mae),
        model_rmse=model_rmse,
        baseline_mae=float(baseline_mae),
        baseline_rmse=baseline_rmse,
        model_beats_baseline_mae=bool(model_mae < baseline_mae),
        permutation_importance_mae=importance_by_feature,
        features=features,
    )


def train_final_model(
    panel: pd.DataFrame,
    *,
    target_column: str,
    estimator: str = "random_forest",
    random_state: int = 42,
) -> dict[str, Any]:
    """Fit on all complete one-year-ahead pairs and return a serializable bundle."""
    supervised, available_features = make_supervised_frame(panel, target_column)
    features = [
        feature for feature in available_features
        if supervised[feature].notna().any()
    ]
    if not features:
        raise ValueError("Aucune variable explicative non manquante.")
    model = _make_model(estimator, random_state)
    model.fit(supervised[features], supervised["target"])
    return {
        "model": model,
        "target": target_column,
        "estimator": estimator,
        "features": features,
        "trained_target_periods": sorted(
            int(value) for value in supervised["target_period"].unique()
        ),
        "training_rows": len(supervised),
        "warning": (
            "Indicateurs prédictifs exploratoires; importance associative, "
            "non causale; validation à renouveler hors période."
        ),
    }


def save_model(bundle: dict[str, Any], destination: str | Path) -> None:
    path = Path(destination)
    path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, path)


def _make_model(estimator: str, random_state: int) -> Pipeline:
    if estimator == "random_forest":
        regressor = RandomForestRegressor(
            n_estimators=300,
            min_samples_leaf=2,
            random_state=random_state,
            n_jobs=1,
        )
        steps = [("imputer", SimpleImputer(strategy="median")), ("model", regressor)]
    elif estimator == "ridge":
        steps = [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            ("model", Ridge(alpha=1.0)),
        ]
    else:
        raise ValueError("estimator doit être random_forest ou ridge.")
    return Pipeline(steps)
