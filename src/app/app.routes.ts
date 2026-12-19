import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { LoginComponent } from './pages/login/login.component';
import { ShellComponent } from './layout/shell.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { TasksComponent } from './pages/tasks/tasks.component';
import { WorkloadComponent } from './pages/workload/workload.component';
import { ClientsComponent } from './pages/clients/clients.component';
import { ReportsComponent } from './pages/reports/reports.component';
import { TeamComponent } from './pages/team/team.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'tasks', component: TasksComponent },
      { path: 'workload', component: WorkloadComponent },
      { path: 'clients', component: ClientsComponent },
      { path: 'reports', component: ReportsComponent },
      { path: 'team', component: TeamComponent },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
