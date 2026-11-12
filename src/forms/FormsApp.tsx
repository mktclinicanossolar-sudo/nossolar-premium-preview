import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
  type Variants,
} from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  EyeOff,
  Heart,
  Loader2,
  PencilLine,
  Send,
  UserRound,
  X,
} from "lucide-react";
import {
  LIMITS,
  QUESTIONS,
  QUESTION_NUMBER,
  SECTIONS,
  SECTION_OF,
  SURVEY_INTRO,
  SURVEY_INTRO_CTA,
  SURVEY_SIGNATURE,
  SURVEY_THANKS,
  SURVEY_TITLE,
  type ChoiceQuestion,
  type Identity,
  type Question,
  type TextQuestion,
} from "../../api/_lib/survey";
import {
  BrandDots,
  BrandLogo,
  easeOut,
  prefersReducedMotion,
  softSpring,
  spring,
  storage,
} from "./shared";

const DRAFT_KEY = "nl-forms-draft-v1";
const SENT_KEY = "nl-forms-sent-v1";
const TOTAL = QUESTIONS.length;
const REVIEW = TOTAL + 1; // passo da revisão
const THANKS = TOTAL + 2;

type Draft = {
  step: number;
  answers: Record<string, string>;
  anonymous: boolean;
  name: string;
  startedAt: number;
};

const freshDraft = (): Draft => ({
  step: 0,
  answers: {},
  anonymous: true,
  name: "",
  startedAt: Date.now(),
});

function vibrate() {
  try {
    navigator.vibrate?.(8);
  } catch {
    /* sem vibração */
  }
}

export default function FormsApp() {
  const [draft, setDraft] = useState<Draft>(() => {
    const saved = storage.get<Draft>(DRAFT_KEY);
    return saved && typeof saved.step === "number" && saved.step <= REVIEW
      ? saved
      : freshDraft();
  });
  const [direction, setDirection] = useState(1);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [alreadySent, setAlreadySent] = useState(
    () => Boolean(storage.get(SENT_KEY)) && draft.step === 0,
  );
  const { step, answers } = draft;

  useEffect(() => {
    if (step > 0 && step < THANKS) storage.set(DRAFT_KEY, draft);
  }, [draft, step]);

  const goTo = useCallback((next: number) => {
    setError("");
    setDraft((d) => {
      setDirection(next >= d.step ? 1 : -1);
      return { ...d, step: next };
    });
  }, []);

  const setAnswer = useCallback((id: string, value: string) => {
    setDraft((d) => ({ ...d, answers: { ...d.answers, [id]: value } }));
  }, []);

  const identityLabel = draft.anonymous
    ? "Anônimo"
    : draft.name.trim() || "Com meu nome";
  const nameMissing = !draft.anonymous && !draft.name.trim();

  async function submit() {
    if (nameMissing) {
      setSheetOpen(true);
      return;
    }
    setSending(true);
    setError("");
    const identity: Identity = draft.anonymous
      ? { anonymous: true }
      : { anonymous: false, name: draft.name.trim() };
    const website =
      (document.getElementById("nl-website") as HTMLInputElement | null)
        ?.value || "";
    try {
      const res = await fetch("/api/forms/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identity,
          answers,
          website,
          durationSec: Math.round((Date.now() - draft.startedAt) / 1000),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok)
        throw new Error(
          data.error || "Não foi possível enviar agora. Tente novamente.",
        );
      storage.remove(DRAFT_KEY);
      storage.set(SENT_KEY, Date.now());
      goTo(THANKS);
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Sem conexão com a internet. Suas respostas estão salvas neste aparelho; tente de novo."
          : (e as Error).message,
      );
    } finally {
      setSending(false);
    }
  }

  const progress = step === 0 ? 0 : step >= REVIEW ? 1 : (step - 1) / TOTAL;
  const question: Question | undefined =
    step >= 1 && step <= TOTAL ? QUESTIONS[step - 1] : undefined;

  let content: ReactNode;
  if (step === 0)
    content = (
      <Welcome
        draft={draft}
        alreadySent={alreadySent}
        onIdentity={(anonymous, name) =>
          setDraft((d) => ({ ...d, anonymous, name }))
        }
        onStart={() => {
          setAlreadySent(false);
          const resume = Object.keys(answers).length > 0;
          setDraft((d) => ({
            ...d,
            startedAt: resume ? d.startedAt : Date.now(),
          }));
          goTo(1);
        }}
      />
    );
  else if (question)
    content = (
      <QuestionStep
        key={question.id}
        question={question}
        value={answers[question.id] || ""}
        onChange={(v) => setAnswer(question.id, v)}
        onAdvance={() => goTo(step + 1)}
      />
    );
  else if (step === REVIEW)
    content = (
      <Review
        draft={draft}
        error={error}
        onEdit={(index) => goTo(index + 1)}
        onIdentity={() => setSheetOpen(true)}
      />
    );
  else
    content = (
      <Thanks
        onRestart={() => {
          setDraft(freshDraft());
          setAlreadySent(false);
          setDirection(-1);
        }}
      />
    );

  const inFlow = step > 0 && step < THANKS;
  const canContinue =
    !question || question.kind !== "choice" || Boolean(answers[question.id]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="nl-stage">
        <p className="nl-desktop-note" aria-hidden="true">
          <BrandDots /> Pesquisa pensada para o celular
        </p>
        <div className="nl-phone">
          <header className="nl-top">
            <BrandLogo />
            <AnimatePresence initial={false}>
              {step < THANKS && (
                <motion.button
                  type="button"
                  className={`nl-chip ${draft.anonymous ? "" : "is-named"}`}
                  onClick={() => setSheetOpen(true)}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  whileTap={{ scale: 0.94 }}
                  transition={spring}
                  aria-label={`Identificação: ${identityLabel}. Alterar`}
                >
                  {draft.anonymous ? (
                    <EyeOff size={14} aria-hidden />
                  ) : (
                    <UserRound size={14} aria-hidden />
                  )}
                  <motion.span
                    key={identityLabel}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    {identityLabel}
                  </motion.span>
                </motion.button>
              )}
            </AnimatePresence>
          </header>

          <AnimatePresence initial={false}>
            {inFlow && (
              <motion.div
                className="nl-progress"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.35, ease: easeOut }}
              >
                <div className="nl-progress-meta" aria-live="polite">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={question ? SECTION_OF[question.id].index : "review"}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={spring}
                    >
                      {question
                        ? `Seção ${SECTION_OF[question.id].index + 1} de ${SECTIONS.length}`
                        : "Revisão"}
                    </motion.span>
                  </AnimatePresence>
                  <span className="nl-count">
                    {question
                      ? `${QUESTION_NUMBER[question.id]} de ${TOTAL}`
                      : `${TOTAL} de ${TOTAL}`}
                  </span>
                </div>
                <div
                  className="nl-bar"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress * 100)}
                  aria-label="Progresso da pesquisa"
                >
                  <motion.div
                    className="nl-bar-fill"
                    animate={{ scaleX: Math.max(progress, 0.02) }}
                    transition={softSpring}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <main className="nl-main">
            <AnimatePresence mode="wait" custom={direction} initial={false}>
              <motion.div
                key={step}
                className="nl-step"
                custom={direction}
                variants={stepVariants}
                initial="enter"
                animate="center"
                exit="exit"
              >
                {content}
              </motion.div>
            </AnimatePresence>
          </main>

          <AnimatePresence initial={false}>
            {inFlow && (
              <motion.footer
                className="nl-footer"
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={spring}
              >
                <motion.button
                  type="button"
                  className="nl-back"
                  onClick={() => goTo(step - 1)}
                  whileTap={{ scale: 0.9 }}
                  aria-label="Voltar"
                >
                  <ArrowLeft size={20} aria-hidden />
                </motion.button>
                {step === REVIEW ? (
                  <motion.button
                    type="button"
                    className="nl-primary"
                    onClick={submit}
                    disabled={sending}
                    whileTap={{ scale: 0.97 }}
                  >
                    {sending ? (
                      <Loader2 size={18} className="nl-spin" aria-hidden />
                    ) : (
                      <Send size={17} aria-hidden />
                    )}
                    <span>{sending ? "Enviando…" : "Enviar respostas"}</span>
                  </motion.button>
                ) : (
                  <motion.button
                    type="button"
                    className="nl-primary"
                    onClick={() => goTo(step + 1)}
                    disabled={!canContinue}
                    whileTap={canContinue ? { scale: 0.97 } : undefined}
                  >
                    <span>
                      {question &&
                      question.kind !== "choice" &&
                      !answers[question.id]?.trim()
                        ? "Pular"
                        : "Continuar"}
                    </span>
                    <ArrowRight
                      size={18}
                      className="nl-primary-arrow"
                      aria-hidden
                    />
                  </motion.button>
                )}
              </motion.footer>
            )}
          </AnimatePresence>

          <IdentitySheet
            open={sheetOpen}
            anonymous={draft.anonymous}
            name={draft.name}
            onClose={() => setSheetOpen(false)}
            onSave={(anonymous, name) => {
              setDraft((d) => ({ ...d, anonymous, name }));
              setSheetOpen(false);
            }}
          />
          {/* Campo invisível contra robôs de spam */}
          <input
            id="nl-website"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            className="nl-hp"
            aria-hidden="true"
          />
        </div>
      </div>
    </MotionConfig>
  );
}

const stepVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 56, filter: "blur(6px)" }),
  center: {
    opacity: 1,
    x: 0,
    filter: "blur(0px)",
    transition: {
      ...spring,
      opacity: { duration: 0.28, ease: easeOut },
      filter: { duration: 0.3 },
    },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -40,
    filter: "blur(4px)",
    transition: { duration: 0.18, ease: [0.4, 0, 1, 1] as const },
  }),
};

const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.1 } },
};
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: spring },
};

function useFocusHeading() {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return ref;
}

/* ---------- Boas-vindas ---------- */

function Welcome({
  draft,
  alreadySent,
  onIdentity,
  onStart,
}: {
  draft: Draft;
  alreadySent: boolean;
  onIdentity: (anonymous: boolean, name: string) => void;
  onStart: () => void;
}) {
  const heading = useFocusHeading();
  const nameRef = useRef<HTMLInputElement>(null);
  const resume = Object.keys(draft.answers).length > 0;
  const nameMissing = !draft.anonymous && !draft.name.trim();
  const [touched, setTouched] = useState(false);

  return (
    <motion.div
      className="nl-welcome"
      variants={listVariants}
      initial="hidden"
      animate="show"
    >
      <motion.p className="nl-eyebrow" variants={itemVariants}>
        <BrandDots /> {SURVEY_TITLE.toUpperCase()}
      </motion.p>
      <motion.h1
        ref={heading}
        tabIndex={-1}
        className="nl-hero-title"
        variants={itemVariants}
      >
        Como foi sua experiência <em>neste ano?</em>
      </motion.h1>
      <motion.p className="nl-lead" variants={itemVariants}>
        {SURVEY_INTRO}
      </motion.p>
      <motion.p className="nl-lead nl-lead-strong" variants={itemVariants}>
        {SURVEY_INTRO_CTA}
      </motion.p>

      {alreadySent && (
        <motion.p className="nl-notice" variants={itemVariants}>
          <Check size={16} aria-hidden /> Recebemos uma resposta deste aparelho.
          Obrigada! Se outra pessoa da família quiser participar, é só começar
          de novo.
        </motion.p>
      )}

      <motion.fieldset className="nl-identity" variants={itemVariants}>
        <legend>Como você quer responder?</legend>
        <IdentityChoice
          anonymous={draft.anonymous}
          onChange={(anonymous) => {
            onIdentity(anonymous, draft.name);
            if (!anonymous) setTimeout(() => nameRef.current?.focus(), 260);
          }}
        />
        <NameField
          show={!draft.anonymous}
          inputRef={nameRef}
          value={draft.name}
          invalid={touched && nameMissing}
          onChange={(name) => onIdentity(false, name)}
          onEnter={() => !nameMissing && onStart()}
        />
        <p className="nl-hint">
          Você pode trocar essa escolha a qualquer momento, no topo da tela.
        </p>
      </motion.fieldset>

      <motion.div variants={itemVariants} className="nl-start">
        <motion.button
          type="button"
          className="nl-primary nl-primary-wide"
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            setTouched(true);
            if (nameMissing) nameRef.current?.focus();
            else onStart();
          }}
        >
          <span>{resume ? "Continuar de onde parei" : "Começar"}</span>
          <ArrowRight size={18} className="nl-primary-arrow" aria-hidden />
        </motion.button>
        <p className="nl-meta">
          {TOTAL} perguntas · cerca de 5 minutos · {SECTIONS.length} seções
        </p>
      </motion.div>
    </motion.div>
  );
}

function IdentityChoice({
  anonymous,
  onChange,
}: {
  anonymous: boolean;
  onChange: (anonymous: boolean) => void;
}) {
  const options = [
    {
      value: true,
      icon: <EyeOff size={18} aria-hidden />,
      title: "Anônimo",
      text: "Sem nome. Recomendado.",
    },
    {
      value: false,
      icon: <UserRound size={18} aria-hidden />,
      title: "Com meu nome",
      text: "A equipe saberá quem respondeu.",
    },
  ];
  return (
    <div className="nl-seg" role="radiogroup" aria-label="Identificação">
      {options.map((o) => {
        const active = anonymous === o.value;
        return (
          <motion.button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            className={`nl-seg-item ${active ? "is-active" : ""}`}
            onClick={() => {
              vibrate();
              onChange(o.value);
            }}
            whileTap={{ scale: 0.96 }}
          >
            {active && (
              <motion.span
                layoutId="seg-bg"
                className="nl-seg-bg"
                transition={spring}
              />
            )}
            <span className="nl-seg-icon">{o.icon}</span>
            <span className="nl-seg-title">{o.title}</span>
            <span className="nl-seg-text">{o.text}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

function NameField({
  show,
  value,
  invalid,
  inputRef,
  onChange,
  onEnter,
}: {
  show: boolean;
  value: string;
  invalid: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChange: (v: string) => void;
  onEnter?: () => void;
}) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          className="nl-name"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.32, ease: easeOut }}
        >
          <label className="nl-field">
            <span>Seu nome</span>
            <input
              ref={inputRef}
              value={value}
              maxLength={LIMITS.name}
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="go"
              placeholder="Digite seu nome"
              aria-invalid={invalid}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
            />
          </label>
          {invalid && (
            <p className="nl-error-inline">
              Escreva seu nome ou escolha “Anônimo”.
            </p>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Perguntas ---------- */

function QuestionStep({
  question,
  value,
  onChange,
  onAdvance,
}: {
  question: Question;
  value: string;
  onChange: (v: string) => void;
  onAdvance: () => void;
}) {
  const heading = useFocusHeading();
  const { section, index } = SECTION_OF[question.id];
  return (
    <div className="nl-question">
      <motion.p
        className="nl-eyebrow"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...spring, delay: 0.04 }}
      >
        <BrandDots /> {section.title.toUpperCase()}
      </motion.p>
      <div className="nl-q-head">
        <motion.span
          className="nl-q-number"
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{
            type: "spring",
            stiffness: 500,
            damping: 22,
            delay: 0.06,
          }}
          data-tone={index % 4}
        >
          {String(QUESTION_NUMBER[question.id]).padStart(2, "0")}
        </motion.span>
        <motion.h2
          ref={heading}
          tabIndex={-1}
          className="nl-q-title"
          id={`q-${question.id}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring, delay: 0.08 }}
        >
          <span className="nl-sr">
            Pergunta {QUESTION_NUMBER[question.id]}:{" "}
          </span>
          {question.title}
        </motion.h2>
      </div>
      {question.kind !== "choice" && question.hint && (
        <motion.p
          className="nl-q-hint"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.14 }}
        >
          {question.hint}
        </motion.p>
      )}
      {question.kind === "choice" ? (
        <ChoiceList
          question={question}
          value={value}
          onChange={onChange}
          onAdvance={onAdvance}
        />
      ) : (
        <TextAnswer
          question={question}
          value={value}
          onChange={onChange}
          onAdvance={onAdvance}
        />
      )}
    </div>
  );
}

function ChoiceList({
  question,
  value,
  onChange,
  onAdvance,
}: {
  question: ChoiceQuestion;
  value: string;
  onChange: (v: string) => void;
  onAdvance: () => void;
}) {
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const reduce = useReducedMotion();

  const pick = (option: string) => {
    vibrate();
    onChange(option);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(onAdvance, reduce ? 200 : 420);
  };

  // Teclas 1–5 escolhem uma opção (útil no computador).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      const n = Number(e.key);
      if (n >= 1 && n <= question.options.length) pick(question.options[n - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <motion.div
      className="nl-options"
      role="radiogroup"
      aria-labelledby={`q-${question.id}`}
      variants={listVariants}
      initial="hidden"
      animate="show"
    >
      {question.options.map((option, i) => {
        const selected = value === option;
        return (
          <motion.button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`nl-option ${selected ? "is-selected" : ""}`}
            variants={itemVariants}
            whileTap={{ scale: 0.975 }}
            onClick={() => pick(option)}
          >
            <span className="nl-option-key" aria-hidden="true">
              {i + 1}
            </span>
            <span className="nl-option-label">{option}</span>
            <span className="nl-radio" aria-hidden="true">
              <AnimatePresence>
                {selected && (
                  <motion.span
                    className="nl-radio-dot"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    transition={{ type: "spring", stiffness: 600, damping: 24 }}
                  >
                    <Check size={13} strokeWidth={3.2} />
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          </motion.button>
        );
      })}
    </motion.div>
  );
}

function TextAnswer({
  question,
  value,
  onChange,
  onAdvance,
}: {
  question: TextQuestion;
  value: string;
  onChange: (v: string) => void;
  onAdvance: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const max = question.kind === "short" ? LIMITS.short : LIMITS.text;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, question.kind === "short" ? 56 : 148)}px`;
  }, [value, question.kind]);
  return (
    <motion.div
      className="nl-text"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...spring, delay: 0.14 }}
    >
      <textarea
        ref={ref}
        value={value}
        rows={question.kind === "short" ? 1 : 4}
        maxLength={max}
        placeholder={question.placeholder}
        aria-labelledby={`q-${question.id}`}
        enterKeyHint={question.kind === "short" ? "next" : "enter"}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (
            e.key === "Enter" &&
            (question.kind === "short" || e.metaKey || e.ctrlKey)
          ) {
            e.preventDefault();
            onAdvance();
          }
        }}
      />
      <div className="nl-text-meta">
        <span className="nl-tag">Opcional</span>
        <span className={value.length > max * 0.9 ? "is-near" : ""}>
          {value.length}/{max}
        </span>
      </div>
    </motion.div>
  );
}

/* ---------- Revisão ---------- */

function Review({
  draft,
  error,
  onEdit,
  onIdentity,
}: {
  draft: Draft;
  error: string;
  onEdit: (index: number) => void;
  onIdentity: () => void;
}) {
  const heading = useFocusHeading();
  const answered = QUESTIONS.filter((q) => draft.answers[q.id]?.trim()).length;
  return (
    <motion.div
      className="nl-review"
      variants={listVariants}
      initial="hidden"
      animate="show"
    >
      <motion.p className="nl-eyebrow" variants={itemVariants}>
        <BrandDots /> QUASE LÁ
      </motion.p>
      <motion.h2
        ref={heading}
        tabIndex={-1}
        className="nl-q-title nl-review-title"
        variants={itemVariants}
      >
        Confira antes de enviar
      </motion.h2>
      <motion.p className="nl-lead" variants={itemVariants}>
        Você respondeu {answered} de {TOTAL} perguntas. Toque em uma resposta
        para mudar.
      </motion.p>

      <motion.button
        type="button"
        className="nl-id-card"
        variants={itemVariants}
        whileTap={{ scale: 0.98 }}
        onClick={onIdentity}
      >
        <span className={`nl-id-icon ${draft.anonymous ? "" : "is-named"}`}>
          {draft.anonymous ? (
            <EyeOff size={18} aria-hidden />
          ) : (
            <UserRound size={18} aria-hidden />
          )}
        </span>
        <span className="nl-id-text">
          <small>Enviar como</small>
          <strong>
            {draft.anonymous
              ? "Anônimo"
              : draft.name.trim() || "Nome não informado"}
          </strong>
        </span>
        <span className="nl-id-change">Trocar</span>
      </motion.button>

      <AnimatePresence>
        {error && (
          <motion.p
            className="nl-error"
            role="alert"
            initial={{ opacity: 0, y: -6, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      <motion.ol className="nl-summary" variants={listVariants}>
        {QUESTIONS.map((q, i) => {
          const answer = draft.answers[q.id]?.trim();
          return (
            <motion.li key={q.id} variants={itemVariants}>
              <button type="button" onClick={() => onEdit(i)}>
                <span className="nl-summary-n">{QUESTION_NUMBER[q.id]}</span>
                <span className="nl-summary-body">
                  <span className="nl-summary-q">{q.title}</span>
                  <span className={`nl-summary-a ${answer ? "" : "is-empty"}`}>
                    {answer || "Sem resposta"}
                  </span>
                </span>
                <PencilLine size={15} className="nl-summary-edit" aria-hidden />
              </button>
            </motion.li>
          );
        })}
      </motion.ol>
    </motion.div>
  );
}

/* ---------- Agradecimento ---------- */

function Thanks({ onRestart }: { onRestart: () => void }) {
  const heading = useFocusHeading();
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let cancelled = false;
    import("canvas-confetti").then(({ default: confetti }) => {
      if (cancelled) return;
      const colors = ["#00aad0", "#f3cc62", "#9cccaa", "#ed8881", "#ffffff"];
      const base = {
        colors,
        disableForReducedMotion: true,
        scalar: 0.9,
        ticks: 220,
      };
      confetti({
        ...base,
        particleCount: 70,
        spread: 75,
        startVelocity: 38,
        origin: { x: 0.5, y: 0.42 },
      });
      setTimeout(
        () =>
          !cancelled &&
          confetti({
            ...base,
            particleCount: 40,
            angle: 60,
            spread: 60,
            origin: { x: 0, y: 0.6 },
          }),
        260,
      );
      setTimeout(
        () =>
          !cancelled &&
          confetti({
            ...base,
            particleCount: 40,
            angle: 120,
            spread: 60,
            origin: { x: 1, y: 0.6 },
          }),
        420,
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="nl-thanks">
      <div className="nl-thanks-mark" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="nl-ring"
            initial={{ scale: 0.4, opacity: 0.6 }}
            animate={{ scale: 1.9, opacity: 0 }}
            transition={{
              duration: 2.4,
              delay: 0.3 + i * 0.5,
              repeat: Infinity,
              repeatDelay: 1.2,
              ease: "easeOut",
            }}
          />
        ))}
        <motion.div
          className="nl-thanks-badge"
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{
            type: "spring",
            stiffness: 320,
            damping: 16,
            delay: 0.1,
          }}
        >
          <svg viewBox="0 0 52 52" width="52" height="52">
            <motion.path
              d="M14 27 L23 36 L39 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.5, delay: 0.45, ease: easeOut }}
            />
          </svg>
          <motion.span
            className="nl-thanks-heart"
            initial={{ scale: 0, y: 6 }}
            animate={{ scale: 1, y: 0 }}
            transition={{
              type: "spring",
              stiffness: 500,
              damping: 14,
              delay: 0.9,
            }}
          >
            <Heart size={16} fill="currentColor" />
          </motion.span>
        </motion.div>
      </div>
      <motion.div
        variants={listVariants}
        initial="hidden"
        animate="show"
        className="nl-thanks-copy"
      >
        <motion.h1 ref={heading} tabIndex={-1} variants={itemVariants}>
          {SURVEY_THANKS[0]}
        </motion.h1>
        <motion.p variants={itemVariants}>{SURVEY_THANKS[1]}</motion.p>
        <motion.p className="nl-signature" variants={itemVariants}>
          <BrandDots /> {SURVEY_SIGNATURE}
        </motion.p>
        <motion.button
          type="button"
          className="nl-link"
          variants={itemVariants}
          onClick={onRestart}
        >
          Outra pessoa da família quer responder
        </motion.button>
      </motion.div>
    </div>
  );
}

/* ---------- Painel de identificação ---------- */

function IdentitySheet({
  open,
  anonymous,
  name,
  onClose,
  onSave,
}: {
  open: boolean;
  anonymous: boolean;
  name: string;
  onClose: () => void;
  onSave: (anonymous: boolean, name: string) => void;
}) {
  const [localAnon, setLocalAnon] = useState(anonymous);
  const [localName, setLocalName] = useState(name);
  const [touched, setTouched] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setLocalAnon(anonymous);
    setLocalName(name);
    setTouched(false);
    const previous = document.activeElement as HTMLElement | null;
    const t = setTimeout(
      () =>
        sheetRef.current
          ?.querySelector<HTMLElement>("[aria-checked=true]")
          ?.focus(),
      80,
    );
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const missing = !localAnon && !localName.trim();
  const save = () => {
    setTouched(true);
    if (missing) return nameRef.current?.focus();
    onSave(localAnon, localName.trim());
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="nl-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={sheetRef}
            className="nl-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="nl-sheet-title"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) =>
              (info.offset.y > 90 || info.velocity.y > 600) && onClose()
            }
          >
            <span className="nl-grabber" aria-hidden="true" />
            <div className="nl-sheet-head">
              <h2 id="nl-sheet-title">Como você quer responder?</h2>
              <button
                type="button"
                className="nl-icon-btn"
                onClick={onClose}
                aria-label="Fechar"
              >
                <X size={18} aria-hidden />
              </button>
            </div>
            <IdentityChoice
              anonymous={localAnon}
              onChange={(a) => {
                setLocalAnon(a);
                if (!a) setTimeout(() => nameRef.current?.focus(), 260);
              }}
            />
            <NameField
              show={!localAnon}
              inputRef={nameRef}
              value={localName}
              invalid={touched && missing}
              onChange={setLocalName}
              onEnter={save}
            />
            <p className="nl-hint">
              {localAnon
                ? "Sua resposta será enviada sem nome. Nenhum dado pessoal é guardado."
                : "Seu nome será enviado junto com todas as respostas."}
            </p>
            <motion.button
              type="button"
              className="nl-primary nl-primary-wide"
              whileTap={{ scale: 0.97 }}
              onClick={save}
            >
              <Check size={18} aria-hidden /> <span>Confirmar</span>
            </motion.button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
