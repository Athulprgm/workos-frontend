import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { Alert, Button, Field } from '../components/ui';
import { useToast } from '../components/Toast';
import { Eye, EyeOff, Lock, Shield, UserCheck } from 'lucide-react';

const EMPTY_FORM = {
    email: '',
    password: '',
    access_key: '',
};

export default function Login() {
    const { login, testerLogin } = useAuth();
    const { isDark, toggleTheme, currentPreset } = useTheme();
    const toast = useToast();
    const navigate = useNavigate();
    const location = useLocation();

    const requestedPortal = new URLSearchParams(location.search).get('portal') === 'tester' ? 'tester' : 'team';
    const [portal, setPortal] = useState(requestedPortal);

    useEffect(() => {
        setPortal(requestedPortal);
    }, [requestedPortal]);
    const [form, setForm] = useState(EMPTY_FORM);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const isTesterPortal = portal === 'tester';

    function update(field) {
        return (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
    }

    function switchPortal(next) {
        setPortal(next);
        setErrors({});
        setMessage(null);
        setForm(EMPTY_FORM);
        setShowPassword(false);
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setErrors({});
        setMessage(null);

        if (isTesterPortal) {
            const trimmedKey = form.access_key.trim();
            if (!trimmedKey) {
                setErrors({ access_key: ['Please enter your tester lock key.'] });
                return;
            }

            setSubmitting(true);
            try {
                await testerLogin({ access_key: trimmedKey });
                toast.success('Testing portal unlocked successfully.');
                navigate('/testing', { replace: true });
            } catch (error) {
                setErrors(error.errors ?? {});
                const errMsg = error.message ?? 'Invalid tester lock key. Please verify with the admin.';
                setMessage(errMsg);
                toast.error(errMsg);
            } finally {
                setSubmitting(false);
            }
        } else {
            if (!form.email || !form.password) {
                setErrors({
                    email: !form.email ? ['Email is required.'] : undefined,
                    password: !form.password ? ['Password is required.'] : undefined,
                });
                return;
            }

            setSubmitting(true);
            try {
                await login({ email: form.email, password: form.password });
                toast.success('Welcome back, Admin!');
                navigate(location.state?.from ?? '/', { replace: true });
            } catch (error) {
                setErrors(error.errors ?? {});
                const errMsg = error.message ?? 'Invalid credentials. Please verify and try again.';
                setMessage(errMsg);
                toast.error(errMsg);
            } finally {
                setSubmitting(false);
            }
        }
    }

    return (
        <div className="relative min-h-screen grid place-items-center bg-surface px-4 py-12 text-ink bg-ambient-surface">
            <div className="absolute top-5 right-5 z-20">
                <button
                    type="button"
                    onClick={toggleTheme}
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1.5 text-xs font-medium text-muted hover:text-ink cursor-pointer shadow-sm"
                    aria-label={isDark ? 'Switch to daylight mode' : 'Switch to dark mode'}
                >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: currentPreset.color }} />
                    <span className="font-medium text-ink-bright">{currentPreset.brand}</span>
                    <span className="text-[10px] text-muted-dim">{isDark ? 'DARK' : 'LIGHT'}</span>
                </button>
            </div>

            <div className="relative z-10 w-full max-w-sm animate-fade-in">
                <div className="mb-6 text-center">
                    <img src="/icon.svg" alt="" aria-hidden="true" className="mx-auto mb-3 h-12 w-12 rounded-2xl shadow-sm" />
                    <h1 className="text-xl font-extrabold tracking-tight text-ink-bright">WorkOS</h1>
                    <p className="mt-1 text-xs text-muted">
                        {isTesterPortal
                            ? 'Unlock Testing Module with Lock Key'
                            : 'Personal Assistant & Engineering OS'}
                    </p>
                </div>

                <div className="island-card p-6">
                    <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-surface-subtle p-1">
                        <button
                            type="button"
                            onClick={() => switchPortal('team')}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                                !isTesterPortal ? 'bg-panel text-ink-bright shadow-sm' : 'text-muted hover:text-ink'
                            }`}
                        >
                            <UserCheck className="h-3.5 w-3.5" /> Admin Login
                        </button>
                        <button
                            type="button"
                            onClick={() => switchPortal('tester')}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                                isTesterPortal ? 'bg-panel text-ink-bright shadow-sm' : 'text-muted hover:text-ink'
                            }`}
                        >
                            <Lock className="h-3.5 w-3.5" /> Tester Lock
                        </button>
                    </div>

                    {message && <Alert tone="error" className="mb-4">{message}</Alert>}

                    <form onSubmit={handleSubmit} noValidate>
                        <div className="flex flex-col gap-4">
                            {!isTesterPortal ? (
                                <>
                                    <Field
                                        id="email"
                                        label="Admin Email"
                                        type="email"
                                        value={form.email}
                                        onChange={update('email')}
                                        error={errors.email?.[0]}
                                        autoComplete="email"
                                        placeholder="admin@workos.com"
                                        required
                                    />

                                    <Field
                                        id="password"
                                        label="Admin Password"
                                        error={errors.password?.[0]}
                                    >
                                        <div className="relative">
                                            <input
                                                id="password"
                                                type={showPassword ? 'text' : 'password'}
                                                value={form.password}
                                                onChange={update('password')}
                                                aria-invalid={errors.password?.[0] ? true : undefined}
                                                aria-describedby={errors.password?.[0] ? 'password-error' : undefined}
                                                autoComplete="current-password"
                                                placeholder="••••••••"
                                                required
                                                className={`w-full rounded-2xl border bg-panel pl-4 pr-11 py-2.5 text-sm text-ink
                                                    placeholder:text-muted-dim transition-all duration-150 focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-accent/30
                                                    ${errors.password?.[0] ? 'border-danger' : 'border-line'}`}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword((visible) => !visible)}
                                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                                aria-pressed={showPassword}
                                                className="absolute inset-y-0 right-0 flex items-center px-3.5 text-muted hover:text-ink transition-colors cursor-pointer"
                                            >
                                                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                            </button>
                                        </div>
                                    </Field>
                                </>
                            ) : (
                                <div className="space-y-4">
                                    <div className="rounded-xl border border-line/80 bg-surface-subtle/50 p-4 text-center">
                                        <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
                                            <Lock className="h-5 w-5" />
                                        </div>
                                        <p className="text-xs font-bold text-ink-bright">Lock Key Authentication</p>
                                        <p className="mt-1 text-[11px] text-muted leading-relaxed">
                                            No username or password needed. Simply enter the tester lock key provided by the admin.
                                        </p>
                                    </div>

                                    <Field
                                        id="access_key"
                                        label="Tester Lock Key"
                                        value={form.access_key}
                                        onChange={update('access_key')}
                                        error={errors.access_key?.[0]}
                                        hint="Testers can only access the Testing module and assigned project bugs."
                                        autoComplete="off"
                                        placeholder="tst_••••••••"
                                        required
                                    />
                                </div>
                            )}
                        </div>

                        <Button
                            type="submit"
                            loading={submitting}
                            className="mt-6 w-full py-2.5 font-bold"
                        >
                            {isTesterPortal ? (
                                <span className="flex items-center justify-center gap-1.5">
                                    <Lock className="h-3.5 w-3.5" /> Unlock Testing Portal
                                </span>
                            ) : (
                                'Sign In as Admin'
                            )}
                        </Button>
                    </form>

                    <div className="mt-6 flex flex-col items-center gap-2 border-t border-line pt-4 text-center text-[11px] text-muted">
                        {isTesterPortal ? (
                            <p className="leading-relaxed">
                                Don&apos;t have a lock key? Contact the administrator to get an assigned testing project key.
                            </p>
                        ) : (
                            <p className="leading-relaxed">
                                Single-admin personal workspace. Registration is closed.
                            </p>
                        )}
                    </div>
                </div>

                {/* Footer Brand Info */}
                <div className="mt-8 text-center text-[11px] text-muted-dim flex items-center justify-center gap-2">
                    <Shield className="h-3.5 w-3.5" />
                    <span>Personal Assistant · WorkOS Isolated Instance</span>
                </div>
            </div>
        </div>
    );
}
