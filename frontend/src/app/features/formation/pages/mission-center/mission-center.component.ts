import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AcademyMissionService, MissionSummary } from '../../services/academy-mission.service';

interface MissionCard {
  id: string;
  title: string;
  description: string;
  difficulty: 'Débutant' | 'Intermédiaire';
  duration: string;
  skill: string;
  objective: string;
  route: string;
  number: string;
}

@Component({
  selector: 'app-mission-center',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './mission-center.component.html',
  styleUrl: './mission-center.component.scss'
})
export class MissionCenterComponent implements OnInit {
  summaries: MissionSummary[] = [];
  constructor(private readonly service: AcademyMissionService) {}
  ngOnInit(): void { this.service.summaries().subscribe({ next: summaries => this.summaries = summaries }); }
  summaryFor(id: string): MissionSummary | undefined { return this.summaries.find(item => item.missionId === id); }
  readonly missions: MissionCard[] = [
    {
      id: 'protect-capital', number: '01', title: 'Protège ton capital',
      description: 'Évalue une situation de marché fictive, dimensionne ton risque ou choisis de rester à l’écart.',
      difficulty: 'Débutant', duration: '8 min', skill: 'Position sizing · Stop-loss',
      objective: 'Limiter le risque par opération et justifier une décision avant l’entrée.',
      route: '/app/formation/mission/protege-ton-capital'
    },
    {
      id: 'fee-trap', number: '02', title: 'Le piège des frais',
      description: 'Compare trois transactions fictives et découvre comment les frais peuvent inverser un résultat brut positif.',
      difficulty: 'Débutant', duration: '6 min', skill: 'Profit & Loss · Frais de transaction',
      objective: 'Calculer le résultat net et retenir la transaction la plus rentable après frais.',
      route: '/app/formation/mission/piege-des-frais'
    },
    {
      id: 'survive-crash', number: '03', title: 'Survivre au crash',
      description: 'Compare des trajectoires de portefeuilles simulées pendant une crise fictive et confronte rendement et drawdown.',
      difficulty: 'Intermédiaire', duration: '10 min', skill: 'Drawdown · Rendement ajusté au risque',
      objective: 'Choisir un profil dont le maximum drawdown reste sous la limite définie.',
      route: '/app/formation/mission/survivre-au-crash'
    }
  ];
}
