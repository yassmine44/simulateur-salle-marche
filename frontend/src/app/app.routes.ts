import { Routes } from '@angular/router';
import { academyAdminUnsavedGuard } from './features/formation/guards/academy-admin-unsaved.guard';

import { HomeComponent }
  from './pages/home/home.component';

import { LoginComponent }
  from './pages/login/login.component';

import { RegisterComponent }
  from './pages/register/register.component';

import { ForgotPasswordComponent }
  from './pages/forgot-password/forgot-password.component';

import { ResetPasswordComponent }
  from './pages/reset-password/reset-password.component';

import { Oauth2CallbackComponent }
  from './pages/oauth2-callback/oauth2-callback.component';

import { AppLayoutComponent }
  from './layouts/app-layout/app-layout.component';

import { DashboardComponent }
  from './pages/dashboard/dashboard.component';

import { ProfileComponent }
  from './pages/profile/profile.component';

import { AdminUsersComponent }
  from './pages/admin-users/admin-users.component';

import { authGuard }
  from './guards/auth.guard';

import { adminGuard }
  from './guards/admin.guard';


export const routes: Routes = [

  // =========================
  // PUBLIC
  // =========================

  {
    path: '',
    component: HomeComponent
  },

  {
    path: 'login',
    component: LoginComponent
  },

  {
    path: 'register',
    component: RegisterComponent
  },

  {
    path: 'forgot-password',
    component: ForgotPasswordComponent
  },

  {
    path: 'reset-password',
    component: ResetPasswordComponent
  },

  {
    path: 'auth/oauth2/callback',
    component: Oauth2CallbackComponent
  },


  // =========================
  // PRIVATE APPLICATION
  // =========================

  {
    path: 'app',

    component:
      AppLayoutComponent,

    canActivate: [
      authGuard
    ],

    children: [

      // =====================
      // DEFAULT
      // =====================

      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },


      // =====================
      // USER
      // =====================

      {
        path: 'dashboard',
        component:
          DashboardComponent
      },

      {
        path: 'profile',
        component:
          ProfileComponent
      },
      {
        path: 'banking-stress',
        loadComponent: () =>
          import('./features/banking-stress/banking-stress.component')
            .then(module => module.BankingStressComponent)
      },
      {
        // Module d'actuariat (cahier des charges §3.7)
        path: 'actuarial',
        loadChildren: () =>
          import('./features/actuarial/actuarial.routes')
            .then(module => module.ACTUARIAL_ROUTES)
      },
      {
  path: 'scenarios',
  loadComponent: () =>
    import('./features/scenarios/scenario-lab.component')
      .then(m => m.ScenarioLabComponent)
},

{
  path: 'scenarios/history',
  loadComponent: () =>
    import('./features/scenarios/scenario-history.component')
      .then(m => m.ScenarioHistoryComponent)
},



      // =====================
      // TRADING
      // =====================

      {
        path: 'trading',

        loadComponent: () =>

          import(
            './features/trading/pages/trading/trading'
          )

            .then(
              module =>
                module.Trading
            )
      },


      // =====================
      // PORTFOLIO
      // =====================

      {
        path: 'portfolio',

        loadComponent: () =>

          import(
            './features/portfolio/pages/portfolio/portfolio'
          )

            .then(
              module =>
                module.Portfolio
            )
      },

      {
        path: 'portfolio/statement',

        loadComponent: () =>

          import(
            './features/portfolio/pages/statement/statement'
          )

            .then(
              module =>
                module.Statement
            )
      },


      // =====================
      // ADMIN USERS
      // =====================

      {
        path: 'admin/users',

        component:
          AdminUsersComponent,

        canActivate: [
          adminGuard
        ]
      },
      {
  path: 'charts',

  loadComponent: () =>

    import(
      './pages/charts/charts.component'
    )

      .then(
        module =>
          module.ChartsComponent
      )
},


      {
        path: 'gamification',

        loadComponent: () =>

          import(
            './features/gamification/pages/gamification/gamification.component'
          )

            .then(
              module =>
                module.GamificationComponent
            )
      },

      {
        path: 'gamification/flash',

        loadComponent: () =>

          import(
            './features/flash/pages/flash-arena/flash-arena.component'
          )

            .then(
              module =>
                module.FlashArenaComponent
            )
      },

      {
        path: 'admin/flash',

        canActivate: [
          adminGuard
        ],

        loadComponent: () =>

          import(
            './features/flash/pages/admin-flash/admin-flash.component'
          )

            .then(
              module =>
                module.AdminFlashComponent
            )
      },

      // =====================
      // FORMATION
      // =====================

      {
        path: 'formation',
        loadComponent: () =>
          import('./features/formation/academy-shell/academy-shell.component')
            .then(module => module.AcademyShellComponent),
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/formation/pages/formation/formation.component')
                .then(module => module.FormationComponent)
          },
          {
            path: 'missions',
            loadComponent: () =>
              import('./features/formation/pages/mission-center/mission-center.component')
                .then(module => module.MissionCenterComponent)
          },
          {
            path: 'missions/progression',
            loadComponent: () =>
              import('./features/formation/pages/mission-progress/mission-progress.component')
                .then(module => module.MissionProgressComponent)
          },
          {
            path: 'coach',
            loadComponent: () =>
              import('./features/formation/pages/learning-coach/learning-coach.component')
                .then(module => module.LearningCoachComponent)
          },
          {
            path: 'lab',
            loadComponent: () =>
              import('./features/formation/pages/academy-lab/academy-lab.component')
                .then(module => module.AcademyLabComponent)
          },
          {
            path: 'mission/protege-ton-capital',
            loadComponent: () =>
              import('./features/formation/pages/protect-capital/protect-capital.component')
                .then(module => module.ProtectCapitalComponent)
          },
          {
            path: 'mission/piege-des-frais',
            loadComponent: () =>
              import('./features/formation/pages/fee-trap/fee-trap.component')
                .then(module => module.FeeTrapComponent)
          },
          {
            path: 'mission/survivre-au-crash',
            loadComponent: () =>
              import('./features/formation/pages/survive-crash/survive-crash.component')
                .then(module => module.SurviveCrashComponent)
          },
          {
            path: 'course/:id',
            loadComponent: () =>
              import('./features/formation/pages/formation-course/formation-course.component')
                .then(module => module.FormationCourseComponent)
          },
          {
            path: 'course/:id/exam',
            loadComponent: () =>
              import('./features/formation/pages/course-exam/course-exam.component')
                .then(module => module.CourseExamComponent)
          },
          {
            path: 'lesson/:id',
            loadComponent: () =>
              import('./features/formation/pages/formation-lesson/formation-lesson.component')
                .then(module => module.FormationLessonComponent)
          }
        ]
      },

            // =====================
      // ADMIN FORMATION
      // =====================

      {
        path: 'admin/formation',

        canDeactivate: [academyAdminUnsavedGuard],
        canActivate: [
          adminGuard
        ],

        loadComponent: () =>

          import(
            './features/formation/pages/admin-formation/admin-formation.component'
          )

            .then(
              module =>
                module.AdminFormationComponent
            )
      },
      {
        path: 'admin/formation/course/:id/learning',
        canDeactivate: [academyAdminUnsavedGuard],
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/formation/pages/admin-course-learning/admin-course-learning.component')
            .then(module => module.AdminCourseLearningComponent)
      },

      {
        // Administration du module d'actuariat (cahier des charges §5)
        path: 'admin/actuarial',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/actuarial/admin/actuarial-admin.component')
            .then(module => module.ActuarialAdminComponent)
      },


      // =====================
      // ADMIN SECURITY CENTER
      // =====================

      {
        path: 'admin/security',

        canActivate: [
          adminGuard
        ],

        loadComponent: () =>

          import(
            './pages/admin/security/security.component'
          )

            .then(
              module =>
                module.SecurityComponent
            )
      }

    ]
  },


  // =========================
  // UNKNOWN ROUTE
  // =========================

  {
    path: '**',
    redirectTo: ''
  }

];
