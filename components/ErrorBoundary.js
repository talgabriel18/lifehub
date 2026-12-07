'use client';
import React from 'react';
import { t } from '@/lib/t';

export default class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { eroare: false }; }
  static getDerivedStateFromError() { return { eroare: true }; }
  componentDidCatch(e) { console.error(e); }
  render() {
    if (!this.state.eroare) return this.props.children;
    return (
      <div className="auth">
        <div className="brand big"><span className="logo">L</span><h1>{t('app.nume')}</h1></div>
        <div className="card pad center">
          <h2>{t('eroare.titlu')}</h2>
          <p className="muted">{t('eroare.text')}</p>
          <button onClick={() => window.location.reload()}>{t('eroare.buton')}</button>
        </div>
      </div>
    );
  }
}
