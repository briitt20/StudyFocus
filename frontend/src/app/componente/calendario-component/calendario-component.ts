import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

interface ActividadCalendario {
  id?: number;
  id_actividad?: number;
  titulo: string;
  tipo: string;
  fecha: string; 
}

interface DiaCelda {
  numero: number;
  fechaISO: string;
  esMesActual: boolean;
  esHoy: boolean;
}

@Component({
  selector: 'app-calendario',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive],
  templateUrl: './calendario-component.html',
  styleUrls: ['./calendario-component.css'] 
})
export class CalendarioComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);
  private apiUrl = 'http://127.0.0.1:8000/api/calendario';

  private nombresMeses = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  anioActual = 2026;
  mesActual = 11; 
  diasGrilla: DiaCelda[] = [];
  actividades: ActividadCalendario[] = [];
  guardando = false;

  nuevaActividad: ActividadCalendario = {
    titulo: '',
    tipo: 'Tarea/Trabajo',
    fecha: '2026-12-03'
  };

  ngOnInit(): void {
    const hoy = new Date();
    this.anioActual = hoy.getFullYear();
    this.mesActual = hoy.getMonth();
    this.nuevaActividad.fecha = this.formatearFechaISO(hoy);

    this.generarGrilla();
    this.cargarActividades();
  }

  get tituloMesAnio(): string {
    return `${this.nombresMeses[this.mesActual]} ${this.anioActual}`;
  }

  get totalExamenes(): number {
    return this.actividades.filter(a =>
      a.tipo.toLowerCase().includes('examen') || a.tipo.toLowerCase().includes('parcial')
    ).length;
  }

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || localStorage.getItem('access_token') || '';
    return new HttpHeaders({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    });
  }

  private formatearFechaISO(fecha: Date): string {
    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, '0');
    const d = String(fecha.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  cambiarMes(delta: number): void {
    this.mesActual += delta;
    if (this.mesActual > 11) {
      this.mesActual = 0;
      this.anioActual++;
    } else if (this.mesActual < 0) {
      this.mesActual = 11;
      this.anioActual--;
    }
    this.generarGrilla();
  }

  generarGrilla(): void {
    const primerDia = new Date(this.anioActual, this.mesActual, 1);
    const ultimoDia = new Date(this.anioActual, this.mesActual + 1, 0);

    const offsetInicio = (primerDia.getDay() + 6) % 7;
    const hoyISO = this.formatearFechaISO(new Date());

    this.diasGrilla = [];

    const ultimoDiaAnterior = new Date(this.anioActual, this.mesActual, 0).getDate();
    for (let i = offsetInicio - 1; i >= 0; i--) {
      this.diasGrilla.push({
        numero: ultimoDiaAnterior - i,
        fechaISO: '',
        esMesActual: false,
        esHoy: false
      });
    }

    for (let d = 1; d <= ultimoDia.getDate(); d++) {
      const mm = String(this.mesActual + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const fechaISO = `${this.anioActual}-${mm}-${dd}`;
      this.diasGrilla.push({
        numero: d,
        fechaISO,
        esMesActual: true,
        esHoy: fechaISO === hoyISO
      });
    }

    let diaSiguiente = 1;
    while (this.diasGrilla.length % 7 !== 0) {
      this.diasGrilla.push({
        numero: diaSiguiente++,
        fechaISO: '',
        esMesActual: false,
        esHoy: false
      });
    }
  }

  cargarActividades(): void {
    this.http.get<any[]>(this.apiUrl, { headers: this.getHeaders() }).subscribe({
      next: (resp) => {
 
        this.actividades = (resp || []).map(item => ({
          id: item.id || item.id_actividad,
          titulo: item.titulo,
          tipo: item.tipo || 'Tarea/Trabajo',
          fecha: String(item.fecha).slice(0, 10)
        }));
      },
      error: (err) => console.error('Error al cargar actividades:', err)
    });
  }

  actividadesPorFecha(fechaISO: string): ActividadCalendario[] {
    if (!fechaISO) return [];
    return this.actividades.filter(a => a.fecha === fechaISO);
  }

  mensajeExito = '';
  mensajeError = '';

  guardarActividad(): void {
   if (!this.nuevaActividad.titulo.trim() || !this.nuevaActividad.fecha || this.guardando) {
      return;
    }

    this.guardando = true;
    this.mensajeExito = '';
    this.mensajeError = '';

    const payload = {
      titulo: this.nuevaActividad.titulo.trim(),
      tipo: this.nuevaActividad.tipo,
      fecha: this.nuevaActividad.fecha
    };

    this.http.post<any>(this.apiUrl, payload, { headers: this.getHeaders() }).subscribe({
      next: () => {
        this.guardando = false;
        this.mensajeExito = '✅ Actividad guardada correctamente';
        this.nuevaActividad.titulo = '';

        // Recarga directo desde SQL Server para pintar al instante el día 3
        this.cargarActividades();

        // Oculta el aviso después de 3 segundos
        setTimeout(() => (this.mensajeExito = ''), 3000);
      },
      error: (err) => {
        console.error('Error al guardar actividad:', err);
        this.guardando = false;
        this.mensajeError = 'No se pudo guardar (revisa los campos en consola)';
      }
    });
  }

  claseColorTipo(tipo: string): string {
    const t = tipo.toLowerCase();
    if (t.includes('examen') || t.includes('parcial')) return 'badge-rojo';
    if (t.includes('quiz')) return 'badge-amarillo';
    if (t.includes('lab') || t.includes('informe')) return 'badge-verde';
    return 'badge-azul';
  }
  cerrarSesion(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('access_token');
    this.router.navigate(['/login']);
  }
}