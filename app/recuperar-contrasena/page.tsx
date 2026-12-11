'use client';
// Restablecer contraseña del backoffice: 1) pedir código al correo, 2) código + contraseña nueva.
// Backend: POST /api/auth/recuperar-contrasena/{solicitar,confirmar} (services/restablecer_contrasena.py).
import { useEffect, useState, FormEvent } from 'react';
import Link from 'next/link';
import { useTenant } from '@/lib/TenantContext';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const LARGO_MINIMO = 8;

const inputCls = 'w-full px-4 py-3 bg-slate-900/50 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all';

async function postJson(ruta: string, body: unknown) {
    const res = await fetch(`${API_URL}/api/auth/recuperar-contrasena/${ruta}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.detail || 'No se pudo completar la solicitud. Intenta nuevamente.');
    return data;
}

export default function RecuperarContrasenaPage() {
    const { config, loading: tenantLoading } = useTenant();
    const [paso, setPaso] = useState<'correo' | 'codigo' | 'listo'>('correo');
    const [email, setEmail] = useState('');
    const [codigo, setCodigo] = useState('');
    const [nueva, setNueva] = useState('');
    const [repetir, setRepetir] = useState('');
    const [verClave, setVerClave] = useState(false);
    const [error, setError] = useState('');
    const [aviso, setAviso] = useState('');
    const [cargando, setCargando] = useState(false);
    const [reenviarEn, setReenviarEn] = useState(0);

    // Correo que venía escrito en el login (?email=)
    useEffect(() => {
        const e = new URLSearchParams(window.location.search).get('email');
        if (e) setEmail(e);
    }, []);

    // Cuenta regresiva para "Reenviar código"
    useEffect(() => {
        if (reenviarEn <= 0) return;
        const t = setTimeout(() => setReenviarEn((s) => s - 1), 1000);
        return () => clearTimeout(t);
    }, [reenviarEn]);

    async function pedirCodigo(e?: FormEvent) {
        e?.preventDefault();
        setError('');
        setCargando(true);
        try {
            const r = await postJson('solicitar', { email: email.trim() });
            setAviso(r.mensaje || 'Si el correo corresponde a una cuenta, te enviamos un código.');
            setReenviarEn(r.reenviar_en ?? 60);
            setPaso('codigo');
        } catch (err: any) {
            setError(err.message);
        } finally {
            setCargando(false);
        }
    }

    async function cambiarContrasena(e: FormEvent) {
        e.preventDefault();
        setError('');
        if (nueva.length < LARGO_MINIMO) return setError(`La contraseña debe tener al menos ${LARGO_MINIMO} caracteres.`);
        if (nueva !== repetir) return setError('Las contraseñas no coinciden.');
        setCargando(true);
        try {
            await postJson('confirmar', { email: email.trim(), codigo: codigo.trim(), nueva_contrasena: nueva });
            setPaso('listo');
        } catch (err: any) {
            setError(err.message);
        } finally {
            setCargando(false);
        }
    }

    const botonCls = 'w-full py-3 px-4 text-white font-semibold rounded-lg shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed border-0 focus:outline-none';
    const botonStyle = { background: 'linear-gradient(to right, var(--color-primario, #5ec8f2), var(--color-secundario, #45a29a))' };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
            <div className="relative z-10 w-full max-w-md px-6">
                <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-700/50 p-8">
                    <div className="text-center mb-6">
                        <h1 className="text-2xl font-bold text-white mb-1">Restablecer contraseña</h1>
                        <p className="text-slate-400 text-sm">
                            {tenantLoading ? '' : (config?.branding.nombre_comercial || config?.tenant.nombre || 'Backoffice')}
                        </p>
                    </div>

                    {error && (
                        <div className="mb-5 p-3 rounded-lg border bg-red-500/10 border-red-500/50 text-sm text-red-400" role="alert">
                            {error}
                        </div>
                    )}

                    {paso === 'correo' && (
                        <form onSubmit={pedirCodigo} className="space-y-5">
                            <p className="text-sm text-slate-300">
                                Ingresa el correo con que entras al sistema. Te enviaremos un código para crear una contraseña nueva.
                            </p>
                            <div>
                                <label htmlFor="email" className="block text-sm font-medium text-slate-300 mb-2">Correo electrónico</label>
                                <input id="email" type="email" autoComplete="username" required value={email}
                                    onChange={(e) => setEmail(e.target.value)} className={inputCls} disabled={cargando} />
                            </div>
                            <button type="submit" disabled={cargando || !email.trim()} className={botonCls} style={botonStyle}>
                                {cargando ? 'Enviando...' : 'Enviar código'}
                            </button>
                        </form>
                    )}

                    {paso === 'codigo' && (
                        <form onSubmit={cambiarContrasena} className="space-y-5">
                            {aviso && (
                                <div className="p-3 rounded-lg bg-teal-500/10 border border-teal-500/40 text-sm text-teal-200">
                                    {aviso} Revisa también la carpeta de spam. El código vence en 15 minutos.
                                </div>
                            )}
                            <div>
                                <label htmlFor="codigo" className="block text-sm font-medium text-slate-300 mb-2">Código de 6 dígitos</label>
                                <input id="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required
                                    value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
                                    className={`${inputCls} text-center text-2xl tracking-[0.5em] font-mono`} placeholder="••••••" disabled={cargando} />
                            </div>
                            <div>
                                <label htmlFor="nueva" className="block text-sm font-medium text-slate-300 mb-2">Contraseña nueva</label>
                                <input id="nueva" type={verClave ? 'text' : 'password'} autoComplete="new-password" required
                                    value={nueva} onChange={(e) => setNueva(e.target.value)} className={inputCls}
                                    placeholder={`Mínimo ${LARGO_MINIMO} caracteres`} disabled={cargando} />
                            </div>
                            <div>
                                <label htmlFor="repetir" className="block text-sm font-medium text-slate-300 mb-2">Repite la contraseña nueva</label>
                                <input id="repetir" type={verClave ? 'text' : 'password'} autoComplete="new-password" required
                                    value={repetir} onChange={(e) => setRepetir(e.target.value)} className={inputCls} disabled={cargando} />
                            </div>
                            <label className="flex items-center gap-2 text-sm text-slate-400 select-none">
                                <input type="checkbox" checked={verClave} onChange={(e) => setVerClave(e.target.checked)} />
                                Mostrar contraseñas
                            </label>
                            <button type="submit" disabled={cargando || codigo.length !== 6} className={botonCls} style={botonStyle}>
                                {cargando ? 'Guardando...' : 'Cambiar contraseña'}
                            </button>
                            <div className="flex justify-between text-sm">
                                <button type="button" onClick={() => { setPaso('correo'); setCodigo(''); setError(''); }}
                                    className="text-slate-400 hover:text-amber-500">
                                    Cambiar correo
                                </button>
                                <button type="button" onClick={() => pedirCodigo()} disabled={cargando || reenviarEn > 0}
                                    className="text-slate-400 hover:text-amber-500 disabled:opacity-50 disabled:hover:text-slate-400">
                                    {reenviarEn > 0 ? `Reenviar código (${reenviarEn}s)` : 'Reenviar código'}
                                </button>
                            </div>
                        </form>
                    )}

                    {paso === 'listo' && (
                        <div className="space-y-5 text-center">
                            <div className="text-4xl">✅</div>
                            <p className="text-slate-200">Tu contraseña se cambió correctamente.</p>
                            <Link href="/login" className={`${botonCls} inline-block`} style={botonStyle}>
                                Ir a iniciar sesión
                            </Link>
                        </div>
                    )}

                    {paso !== 'listo' && (
                        <div className="mt-6 pt-5 border-t border-slate-700 text-center">
                            <Link href="/login" className="text-sm text-slate-400 hover:text-amber-500">← Volver al inicio de sesión</Link>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
