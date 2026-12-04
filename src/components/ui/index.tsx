import React from 'react'

/* ── Button ── */
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'accent' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  fullWidth?: boolean
}

export function Button({
  variant = 'primary', size = 'md', loading, fullWidth,
  children, disabled, className = '', ...rest
}: ButtonProps) {
  return (
    <button
      className={`btn btn--${variant} btn--${size} ${fullWidth ? 'btn--full' : ''} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <span className="btn-spinner" /> : children}
    </button>
  )
}

/* ── Input ── */
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  iconRight?: React.ReactNode
  iconLeft?: React.ReactNode
  suffix?: string
}

export function Input({ label, error, hint, iconRight, iconLeft, suffix, className = '', id, ...rest }: InputProps) {
  const inputId = id ?? label?.toLowerCase().replace(/\s/g, '-')
  return (
    <div className={`field ${error ? 'field--error' : ''} ${className}`}>
      {label && <label className="field-label" htmlFor={inputId}>{label}</label>}
      <div className="field-wrap">
        {iconLeft && <span className="field-icon field-icon--left">{iconLeft}</span>}
        <input id={inputId} className={`field-input ${iconLeft ? 'pl-icon' : ''} ${iconRight || suffix ? 'pr-icon' : ''}`} {...rest} />
        {suffix && <span className="field-suffix">{suffix}</span>}
        {iconRight && <span className="field-icon field-icon--right">{iconRight}</span>}
      </div>
      {error && <p className="field-msg field-msg--error">{error}</p>}
      {hint && !error && <p className="field-msg">{hint}</p>}
    </div>
  )
}

/* ── Badge ── */
type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'online'
interface BadgeProps { variant?: BadgeVariant; children: React.ReactNode; dot?: boolean }

// Siglas que se quedan en mayúsculas al pasar un estado a minúsculas
const SIGLAS = new Set(['SEP', 'SOS', 'INE', 'CURP', 'RFC', 'CLABE', 'SPEI', 'ID', 'CSV', 'PDF'])

/** "EN REVISIÓN" → "En revisión". Los estados llegan del backend en mayúsculas; aquí se leen como texto normal. */
function enOracion(texto: string) {
  if (!/[A-ZÁÉÍÓÚÑ]/.test(texto) || texto !== texto.toUpperCase()) return texto
  const palabras = texto.toLowerCase().split(' ').map(p => (SIGLAS.has(p.toUpperCase()) ? p.toUpperCase() : p))
  const frase = palabras.join(' ')
  return frase.charAt(0).toUpperCase() + frase.slice(1)
}

export function Badge({ variant = 'neutral', dot, children }: BadgeProps) {
  return (
    <span className={`badge badge--${variant}`}>
      {dot && <span className="badge-dot" />}
      {typeof children === 'string' ? enOracion(children) : children}
    </span>
  )
}

/* ── StatCard ── */
// Mismo lenguaje visual que las tarjetas KPI del dashboard
type StatTone = 'navy' | 'blue' | 'amber' | 'orange' | 'green' | 'red'
interface StatCardProps {
  label: string
  value: React.ReactNode
  icon: React.ReactNode
  tone?: StatTone
  suffix?: string
  note?: React.ReactNode
}

export function StatCard({ label, value, icon, tone = 'navy', suffix, note }: StatCardProps) {
  return (
    <div className="stat-card">
      <div className="stat-head">
        <span className={`stat-icon stat-icon--${tone}`}>{icon}</span>
        <span className="stat-label">{label}</span>
      </div>
      <p className="stat-value">
        {value}{suffix && <span className="stat-suffix"> {suffix}</span>}
      </p>
      {note && <p className="stat-note">{note}</p>}
    </div>
  )
}
