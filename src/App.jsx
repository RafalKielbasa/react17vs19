import {
  createContext,
  Suspense,
  use,
  useActionState,
  useMemo,
  useOptimistic,
  useRef,
  useState,
} from 'react'
import React from 'react'
import { useFormStatus } from 'react-dom'
import './App.css'

const ThemeContext = createContext('light')

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error.message || 'Nieznany blad' }
  }

  render() {
    if (this.state.hasError) {
      return <p className='error'>Blad: {this.state.message}</p>
    }

    return this.props.children
  }
}

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function fetchUserMock(seed) {
  return wait(900).then(() => {
    if (seed % 5 === 0) {
      throw new Error('Symulowany blad pobierania')
    }

    const names = ['Ada', 'Bartek', 'Celina', 'Dawid', 'Ewa']
    return { name: names[seed % names.length] }
  })
}

function UserProfile({ userPromise }) {
  const user = use(userPromise)
  return <h3 className='demoTitle'>Czesc, {user.name}!</h3>
}

function UsePromiseDemo() {
  const [seed, setSeed] = useState(1)
  const userPromise = useMemo(() => fetchUserMock(seed), [seed])

  return (
    <article className='card'>
      <h2>use() + Suspense</h2>
      <p>
        Promise jest tworzony wyzej, a komponent podrzedny ma tylko happy path.
      </p>
      <button type='button' onClick={() => setSeed((n) => n + 1)}>
        Pobierz kolejnego uzytkownika
      </button>
      <ErrorBoundary>
        <Suspense fallback={<p className='muted'>Ladowanie uzytkownika...</p>}>
          <UserProfile userPromise={userPromise} />
        </Suspense>
      </ErrorBoundary>
    </article>
  )
}

function UseContextConditionalButton({ show }) {
  if (!show) {
    return (
      <p className='muted'>
        Przycisk ukryty, use(Context) nie zostalo wywolane.
      </p>
    )
  }

  const theme = use(ThemeContext)
  return <button type='button'>Motyw z kontekstu: {theme}</button>
}

function UseContextDemo() {
  const [show, setShow] = useState(true)

  return (
    <article className='card'>
      <h2>use() z Context</h2>
      <p>W React 19 mozna odczytac context warunkowo.</p>
      <ThemeContext.Provider value='sunset'>
        <label className='toggle'>
          <input
            type='checkbox'
            checked={show}
            onChange={(e) => setShow(e.target.checked)}
          />
          Pokaz przycisk
        </label>
        <UseContextConditionalButton show={show} />
      </ThemeContext.Provider>
    </article>
  )
}

async function subscribeAction(prevState, formData) {
  await wait(900)
  const email = String(formData.get('email') || '').trim()

  if (!email.includes('@')) {
    return { success: false, error: 'Podaj poprawny e-mail.' }
  }

  if (email.endsWith('@test.pl')) {
    return { success: false, error: 'Domena @test.pl jest zablokowana.' }
  }

  return { success: true, error: '' }
}

function NewsletterDemo() {
  const [state, formAction, isPending] = useActionState(subscribeAction, {
    success: false,
    error: '',
  })

  return (
    <article className='card'>
      <h2>useActionState</h2>
      <p>Formularz ma pending i state bez recznego onSubmit.</p>
      <form action={formAction} className='formStack'>
        <input
          name='email'
          type='email'
          placeholder='np. ala@firma.pl'
          disabled={isPending}
          required
        />
        <button type='submit' disabled={isPending}>
          {isPending ? 'Zapisywanie...' : 'Zapisz do newslettera'}
        </button>
      </form>
      {state.error && <p className='error'>{state.error}</p>}
      {state.success && <p className='success'>Dziekujemy, zapisano.</p>}
    </article>
  )
}

function SubmitButton() {
  const { pending } = useFormStatus()

  return (
    <button type='submit' disabled={pending}>
      {pending ? 'Wysylanie...' : 'Zaloguj'}
    </button>
  )
}

async function loginAction(formData) {
  await wait(1000)
  const email = String(formData.get('email') || '')
  const password = String(formData.get('password') || '')

  if (!email || !password) {
    throw new Error('Brak danych logowania')
  }
}

function FormStatusDemo() {
  const [message, setMessage] = useState('')

  return (
    <article className='card'>
      <h2>useFormStatus</h2>
      <p>Przycisk potomny sam zna pending najblizszego formularza.</p>
      <form
        action={async (formData) => {
          try {
            await loginAction(formData)
            setMessage('Zalogowano (symulacja).')
          } catch {
            setMessage('Uzupelnij oba pola.')
          }
        }}
        className='formStack'
      >
        <input name='email' type='email' placeholder='Email' />
        <input name='password' type='password' placeholder='Haslo' />
        <SubmitButton />
      </form>
      {message && <p className='muted'>{message}</p>}
    </article>
  )
}

function ChatDemo() {
  const [messages, setMessages] = useState([
    { id: 1, text: 'Hej! To dziala.' },
    { id: 2, text: 'Mozesz wyslac nowa wiadomosc.' },
  ])
  const formRef = useRef(null)

  const [optimisticMessages, addOptimistic] = useOptimistic(
    messages,
    (current, newText) => [
      ...current,
      { id: crypto.randomUUID(), text: newText, sending: true },
    ],
  )

  return (
    <article className='card'>
      <h2>useOptimistic</h2>
      <p>Wiadomosc pojawia sie natychmiast, zanim "serwer" odpowie.</p>
      <div className='chatBox'>
        {optimisticMessages.map((message) => (
          <p
            key={message.id}
            className={message.sending ? 'message sending' : 'message'}
          >
            {message.text}
          </p>
        ))}
      </div>
      <form
        ref={formRef}
        action={async (formData) => {
          const text = String(formData.get('text') || '').trim()

          if (!text) {
            return
          }

          formRef.current?.reset()
          addOptimistic(text)
          await wait(1100)

          setMessages((current) => [
            ...current,
            { id: crypto.randomUUID(), text, sending: false },
          ])
        }}
        className='inlineForm'
      >
        <input name='text' placeholder='Napisz wiadomosc' />
        <button type='submit'>Wyslij</button>
      </form>
    </article>
  )
}

function FocusInput({ placeholder, ref }) {
  return <input ref={ref} placeholder={placeholder} />
}

function RefAsPropDemo() {
  const emailRef = useRef(null)

  return (
    <article className='card'>
      <h2>ref jako zwykly prop</h2>
      <p>Bez forwardRef. Komponent funkcyjny przyjmuje ref bezposrednio.</p>
      <div className='inlineForm'>
        <FocusInput ref={emailRef} placeholder='Email' />
        <button type='button' onClick={() => emailRef.current?.focus()}>
          Fokusuj pole
        </button>
      </div>
    </article>
  )
}

function createPainter(node) {
  const ctx = node.getContext('2d')
  let frame = 0
  let rafId = 0

  const draw = () => {
    frame += 1
    const width = node.width
    const height = node.height
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = '#ff6b35'
    const radius = 10 + Math.abs(Math.sin(frame / 20)) * 14
    ctx.beginPath()
    ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2)
    ctx.fill()
    rafId = requestAnimationFrame(draw)
  }

  draw()

  return {
    destroy() {
      cancelAnimationFrame(rafId)
      ctx.clearRect(0, 0, node.width, node.height)
    },
  }
}

function RefCleanupDemo() {
  const [mounted, setMounted] = useState(true)

  return (
    <article className='card'>
      <h2>ref callback z cleanup</h2>
      <p>Callback ref moze zwrocic cleanup, jak useEffect.</p>
      <button type='button' onClick={() => setMounted((m) => !m)}>
        {mounted ? 'Unmount canvas' : 'Mount canvas'}
      </button>
      {mounted && (
        <canvas
          width='220'
          height='120'
          className='canvas'
          ref={(node) => {
            if (!node) {
              return
            }

            const painter = createPainter(node)
            return () => {
              painter.destroy()
            }
          }}
        />
      )}
    </article>
  )
}

function ServerFeaturesPanel() {
  return (
    <article className='card wide'>
      <h2>Server Components i Server Actions</h2>
      <p>
        Te funkcje sa natywne dla srodowisk RSC, np. Next.js App Router. W tej
        aplikacji Vite pokazujemy ich role i przeplyw, ale bez pelnego runtime
        serwerowego.
      </p>
      <ul className='featureList'>
        <li>
          Server Component: async render po stronie serwera, zero JS w kliencie.
        </li>
        <li>Mixed tree: Server moze renderowac Client, ale nie odwrotnie.</li>
        <li>
          Server Action: form action wywoluje funkcje serwerowa bez recznego
          API.
        </li>
      </ul>
    </article>
  )
}

function App() {
  return (
    <main className='layout'>
      <header className='hero'>
        <p className='eyebrow'>LIVE DEMO</p>
        <h1>React 19: Nowe Mozliwosci w Praktyce</h1>
        <p>
          Jedna aplikacja oparta o dostarczone snippety: nowe hooki, formularze,
          optimistic UI i uproszczone refy.
        </p>
      </header>

      <section className='grid'>
        <UsePromiseDemo />
        <UseContextDemo />
        <NewsletterDemo />
        <FormStatusDemo />
        <ChatDemo />
        <RefAsPropDemo />
        <RefCleanupDemo />
        <ServerFeaturesPanel />
      </section>
    </main>
  )
}

export default App
