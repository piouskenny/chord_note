import { useState } from 'react'
import { Disc3, KeyRound, Mail, Sparkles, Sun, Moon } from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { ThemeMode } from '../lib/theme'

interface AuthViewProps {
  theme: ThemeMode
  onToggleTheme: () => void
}

type AuthTab = 'password' | 'magic_link'
type PasswordMode = 'sign_in' | 'sign_up'

export function AuthView({ theme, onToggleTheme }: AuthViewProps) {
  const [authTab, setAuthTab] = useState<AuthTab>('password')
  const [passwordMode, setPasswordMode] = useState<PasswordMode>('sign_in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!supabase) return

    setErrorMsg(null)
    setInfoMsg(null)
    setLoading(true)

    try {
      const cleanEmail = email.trim()
      if (!cleanEmail) {
        throw new Error('Please enter your email address.')
      }

      if (authTab === 'magic_link') {
        const { error } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            emailRedirectTo: window.location.origin,
          },
        })
        if (error) throw error
        setInfoMsg('Magic link sent! Check your inbox to sign in directly.')
      } else if (passwordMode === 'sign_in') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })
        if (error) throw error
      } else {
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.')
        }
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        })
        if (error) throw error
        if (!data.session) {
          setInfoMsg('Account created! Check your email to confirm your address before signing in.')
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Authentication failed.'
      setErrorMsg(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh flex flex-col justify-between px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between max-w-md w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Disc3 className="w-5 h-5" />
          </div>
          <span className="font-semibold tracking-tight text-lg">ChordNote</span>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle color theme"
          className="p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <div className="max-w-md w-full mx-auto my-auto py-8">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-2xl shadow-black/20">
          <div className="mb-6">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-[var(--accent-amber-soft)] text-[var(--chord-text)] mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              Songwriting & Voice Sketch Studio
            </span>
            <h1 className="text-2xl font-bold tracking-tight">Keep every song together</h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1.5">
              Lyrics, floating chords, syllable counts, key theory, and pinned voice takes synced across devices.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] mb-5">
            <button
              type="button"
              onClick={() => {
                setAuthTab('password')
                setErrorMsg(null)
                setInfoMsg(null)
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition ${
                authTab === 'password'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              Password
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('magic_link')
                setErrorMsg(null)
                setInfoMsg(null)
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition ${
                authTab === 'magic_link'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Magic Link
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.fm"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] focus:border-amber-500 focus:outline-none text-sm"
              />
            </div>

            {authTab === 'password' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="auth-password" className="text-xs font-medium text-[var(--text-secondary)]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setPasswordMode((m) => (m === 'sign_in' ? 'sign_up' : 'sign_in'))
                      setErrorMsg(null)
                      setInfoMsg(null)
                    }}
                    className="text-xs text-[var(--chord-text)] hover:underline"
                  >
                    {passwordMode === 'sign_in' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
                  </button>
                </div>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={passwordMode === 'sign_in' ? 'current-password' : 'new-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] focus:border-amber-500 focus:outline-none text-sm"
                />
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs">
                {infoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition cursor-pointer"
            >
              {loading
                ? 'Working...'
                : authTab === 'magic_link'
                  ? 'Send Magic Link'
                  : passwordMode === 'sign_in'
                    ? 'Sign In to Studio'
                    : 'Create Studio Account'}
            </button>
          </form>
        </div>
      </div>

      <p className="text-center text-xs text-[var(--text-muted)] max-w-md mx-auto">
        Installable PWA for iOS, Android & Desktop · Private cloud sync via Supabase
      </p>
    </div>
  )
}
