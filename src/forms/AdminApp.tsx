import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useAnimationControls,
} from "motion/react";
import {
  BarChart3,
  Download,
  Trash2,
  CheckCircle2,
  Eye,
  EyeOff,
  Filter,
  Loader2,
  LockKeyhole,
  LogOut,
  MessageSquareText,
  RefreshCw,
  Rows3,
  Search,
  UserRound,
  X,
} from "lucide-react";
import {
  QUESTIONS,
  QUESTION_NUMBER,
  SECTIONS,
  type ChoiceQuestion,
  type StoredResponse,
  type TextQuestion,
} from "../../api/_lib/survey";
import { BrandDots, BrandLogo, easeOut, spring } from "./shared";

const CHOICES = QUESTIONS.filter(
  (q): q is ChoiceQuestion => q.kind === "choice",
);
const TEXTS = QUESTIONS.filter((q): q is TextQuestion => q.kind !== "choice");

type Auth = "checking" | "out" | "in" | "unconfigured";
type Period = "all" | "7" | "30" | "custom";
type IdentityFilter = "all" | "anon" | "named";
type Tab = "resumo" | "abertas" | "respostas";

const dateFmt = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});
const dayFmt = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
});
const formatDate = (iso: string) => dateFmt.format(new Date(iso));

export default function AdminApp() {
  const [auth, setAuth] = useState<Auth>("checking");
  useEffect(() => {
    fetch("/api/forms/login", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((d: { authenticated: boolean; configured: boolean }) =>
        setAuth(d.authenticated ? "in" : d.configured ? "out" : "unconfigured"),
      )
      .catch(() => setAuth("out"));
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {auth === "in" ? (
          <motion.div
            key="dash"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Dashboard onLogout={() => setAuth("out")} />
          </motion.div>
        ) : auth === "checking" ? (
          <div key="check" className="ad-center">
            <Loader2 className="nl-spin" aria-label="Carregando" />
          </div>
        ) : (
          <motion.div
            key="login"
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.2 }}
          >
            <Login
              unconfigured={auth === "unconfigured"}
              onSuccess={() => setAuth("in")}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

/* ---------- Entrar ---------- */

function Login({
  unconfigured,
  onSuccess,
}: {
  unconfigured: boolean;
  onSuccess: () => void;
}) {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const shake = useAnimationControls();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/forms/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Não foi possível entrar.");
      onSuccess();
    } catch (err) {
      setError((err as Error).message);
      shake.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.4 } });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ad-login">
      <motion.div
        className="ad-login-wrap"
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={spring}
      >
        <motion.form
          className="ad-login-card"
          onSubmit={submit}
          animate={shake}
        >
          <BrandLogo className="ad-login-logo" />
          <span className="ad-lock">
            <LockKeyhole size={22} aria-hidden />
          </span>
          <h1>Respostas da pesquisa</h1>
          <p>Área restrita da Clínica Nosso Lar.</p>
          {unconfigured ? (
            <p className="nl-error" role="alert">
              O acesso ainda não foi configurado. Defina FORMS_ADMIN_PASSWORD e
              FORMS_SESSION_SECRET nas variáveis de ambiente do projeto.
            </p>
          ) : (
            <>
              <label className="nl-field ad-pass">
                <span>Senha</span>
                <div>
                  <input
                    type={show ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    autoFocus
                    aria-invalid={Boolean(error)}
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? "Ocultar senha" : "Mostrar senha"}
                  >
                    {show ? (
                      <EyeOff size={18} aria-hidden />
                    ) : (
                      <Eye size={18} aria-hidden />
                    )}
                  </button>
                </div>
              </label>
              {error && (
                <p className="nl-error-inline" role="alert">
                  {error}
                </p>
              )}
              <motion.button
                type="submit"
                className="nl-primary nl-primary-wide"
                disabled={loading || !password}
                whileTap={{ scale: 0.97 }}
              >
                {loading ? (
                  <Loader2 size={18} className="nl-spin" aria-hidden />
                ) : (
                  <LockKeyhole size={17} aria-hidden />
                )}
                <span>{loading ? "Entrando…" : "Entrar"}</span>
              </motion.button>
            </>
          )}
        </motion.form>
      </motion.div>
    </div>
  );
}

/* ---------- Painel ---------- */

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [responses, setResponses] = useState<StoredResponse[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("resumo");
  const [period, setPeriod] = useState<Period>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [identity, setIdentity] = useState<IdentityFilter>("all");
  const [answerFilter, setAnswerFilter] = useState<{
    q: string;
    option: string;
  } | null>(null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<StoredResponse | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [toast, setToast] = useState("");
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/forms/responses", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (res.status === 401) return onLogout();
      const data = (await res.json()) as {
        responses?: StoredResponse[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Erro ao carregar.");
      setResponses(data.responses || []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [onLogout]);
  useEffect(() => {
    load();
  }, [load]);

  async function logout() {
    await fetch("/api/forms/login", {
      method: "DELETE",
      credentials: "same-origin",
    }).catch(() => undefined);
    onLogout();
  }

  const filtered = useMemo(() => {
    if (!responses) return [];
    const now = Date.now();
    const fromTime =
      period === "custom" && from
        ? new Date(`${from}T00:00:00`).getTime()
        : null;
    const toTime =
      period === "custom" && to ? new Date(`${to}T23:59:59`).getTime() : null;
    const term = normalize(search.trim());
    return responses.filter((r) => {
      const t = new Date(r.createdAt).getTime();
      if (period === "7" && now - t > 7 * 864e5) return false;
      if (period === "30" && now - t > 30 * 864e5) return false;
      if (fromTime && t < fromTime) return false;
      if (toTime && t > toTime) return false;
      if (identity === "anon" && !r.identity.anonymous) return false;
      if (identity === "named" && r.identity.anonymous) return false;
      if (answerFilter && r.answers[answerFilter.q] !== answerFilter.option)
        return false;
      if (term) {
        const hay = normalize(
          [
            r.identity.anonymous ? "" : r.identity.name,
            ...Object.values(r.answers),
          ].join(" "),
        );
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [responses, period, from, to, identity, answerFilter, search]);

  const activeFilters =
    (period !== "all" ? 1 : 0) +
    (identity !== "all" ? 1 : 0) +
    (answerFilter ? 1 : 0) +
    (search ? 1 : 0);
  const clearFilters = () => {
    setPeriod("all");
    setFrom("");
    setTo("");
    setIdentity("all");
    setAnswerFilter(null);
    setSearch("");
  };

  const stats = useMemo(() => {
    const total = filtered.length;
    const anon = filtered.filter((r) => r.identity.anonymous).length;
    const week = filtered.filter(
      (r) => Date.now() - new Date(r.createdAt).getTime() <= 7 * 864e5,
    ).length;
    const durations = filtered
      .map((r) => r.durationSec)
      .filter((d): d is number => typeof d === "number" && d < 7200);
    const avg = durations.length
      ? durations.reduce((a, b) => a + b, 0) / durations.length
      : 0;
    const satisfied = filtered.filter((r) =>
      ["Muito satisfatória", "Satisfatória"].includes(
        r.answers.experiencia_geral,
      ),
    ).length;
    return { total, anon, named: total - anon, week, avg, satisfied };
  }, [filtered]);

  return (
    <div className="ad">
      <header className="ad-top">
        <div className="ad-top-inner">
          <BrandLogo className="ad-logo" />
          <div className="ad-top-actions">
            <IconButton label="Atualizar" onClick={load} disabled={loading}>
              <RefreshCw
                size={17}
                className={loading ? "nl-spin" : ""}
                aria-hidden
              />
            </IconButton>
            <IconButton
              label="Exportar CSV"
              onClick={() => exportCsv(filtered)}
              disabled={!filtered.length}
            >
              <Download size={17} aria-hidden />
            </IconButton>
            <IconButton label="Sair" onClick={logout}>
              <LogOut size={17} aria-hidden />
            </IconButton>
          </div>
        </div>
      </header>

      <main className="ad-main">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
        >
          <p className="nl-eyebrow">
            <BrandDots /> PESQUISA DE SATISFAÇÃO
          </p>
          <h1 className="ad-title">Respostas das famílias</h1>
        </motion.div>

        {error && (
          <p className="nl-error" role="alert">
            {error}
          </p>
        )}

        <section className="ad-tiles" aria-label="Resumo">
          <Tile label="Respostas" value={stats.total} accent="blue" delay={0} />
          <Tile
            label="Anônimas · com nome"
            value={`${stats.anon} · ${stats.named}`}
            accent="yellow"
            delay={1}
          />
          <Tile
            label="Últimos 7 dias"
            value={stats.week}
            accent="mint"
            delay={2}
          />
          <Tile
            label="Experiência satisfatória"
            value={
              stats.total
                ? `${Math.round((stats.satisfied / stats.total) * 100)}%`
                : "—"
            }
            hint={
              stats.avg
                ? `Tempo médio ${Math.max(1, Math.round(stats.avg / 60))} min`
                : undefined
            }
            accent="red"
            delay={3}
          />
        </section>

        <div className="ad-toolbar">
          <label className="ad-search">
            <Search size={17} aria-hidden />
            <input
              type="search"
              placeholder="Buscar em nomes e respostas"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Buscar"
            />
          </label>
          <button
            type="button"
            className={`ad-filter-btn ${filtersOpen || activeFilters ? "is-on" : ""}`}
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
          >
            <Filter size={16} aria-hidden /> Filtros
            {activeFilters > 0 && (
              <span className="ad-badge">{activeFilters}</span>
            )}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {filtersOpen && (
            <motion.div
              className="ad-filters"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: easeOut }}
            >
              <div className="ad-filters-inner">
                <FilterGroup label="Período">
                  <Pills
                    value={period}
                    onChange={(v) => setPeriod(v as Period)}
                    options={[
                      ["all", "Tudo"],
                      ["7", "7 dias"],
                      ["30", "30 dias"],
                      ["custom", "Datas"],
                    ]}
                  />
                  {period === "custom" && (
                    <div className="ad-dates">
                      <label>
                        De{" "}
                        <input
                          type="date"
                          value={from}
                          onChange={(e) => setFrom(e.target.value)}
                        />
                      </label>
                      <label>
                        Até{" "}
                        <input
                          type="date"
                          value={to}
                          onChange={(e) => setTo(e.target.value)}
                        />
                      </label>
                    </div>
                  )}
                </FilterGroup>
                <FilterGroup label="Identificação">
                  <Pills
                    value={identity}
                    onChange={(v) => setIdentity(v as IdentityFilter)}
                    options={[
                      ["all", "Todas"],
                      ["anon", "Anônimas"],
                      ["named", "Com nome"],
                    ]}
                  />
                </FilterGroup>
                <FilterGroup label="Quem respondeu…">
                  <div className="ad-selects">
                    <select
                      value={answerFilter?.q || ""}
                      onChange={(e) =>
                        setAnswerFilter(
                          e.target.value
                            ? {
                                q: e.target.value,
                                option: CHOICES.find(
                                  (c) => c.id === e.target.value,
                                )!.options[0],
                              }
                            : null,
                        )
                      }
                      aria-label="Pergunta"
                    >
                      <option value="">Qualquer pergunta</option>
                      {CHOICES.map((q) => (
                        <option key={q.id} value={q.id}>
                          {QUESTION_NUMBER[q.id]}. {q.title}
                        </option>
                      ))}
                    </select>
                    {answerFilter && (
                      <select
                        value={answerFilter.option}
                        onChange={(e) =>
                          setAnswerFilter({
                            ...answerFilter,
                            option: e.target.value,
                          })
                        }
                        aria-label="Resposta"
                      >
                        {CHOICES.find(
                          (c) => c.id === answerFilter.q,
                        )!.options.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </FilterGroup>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeFilters > 0 && (
            <motion.div
              className="ad-active"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              <span>
                Mostrando <strong>{filtered.length}</strong> de{" "}
                {responses?.length ?? 0} respostas
                {answerFilter && (
                  <>
                    {" "}
                    · P{QUESTION_NUMBER[answerFilter.q]}: “{answerFilter.option}
                    ”
                  </>
                )}
              </span>
              <button type="button" onClick={clearFilters}>
                Limpar
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <nav className="ad-tabs" role="tablist" aria-label="Visualização">
          {(
            [
              [
                "resumo",
                "Gráficos",
                <BarChart3 size={16} key="i" aria-hidden />,
              ],
              [
                "abertas",
                "Respostas abertas",
                <MessageSquareText size={16} key="i" aria-hidden />,
              ],
              [
                "respostas",
                "Por pessoa",
                <Rows3 size={16} key="i" aria-hidden />,
              ],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? "is-active" : ""}
              onClick={() => setTab(id)}
            >
              {tab === id && (
                <motion.span
                  layoutId="ad-tab"
                  className="ad-tab-bg"
                  transition={spring}
                />
              )}
              <span className="ad-tab-label">
                {icon}
                {label}
              </span>
            </button>
          ))}
        </nav>

        {responses === null ? (
          <div className="ad-center ad-pad">
            <Loader2 className="nl-spin" aria-label="Carregando respostas" />
          </div>
        ) : responses.length === 0 ? (
          <Empty text="Ainda não há respostas. Compartilhe o link da pesquisa com as famílias." />
        ) : filtered.length === 0 ? (
          <Empty
            text="Nenhuma resposta corresponde aos filtros."
            action={{ label: "Limpar filtros", onClick: clearFilters }}
          />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: easeOut }}
            >
              {tab === "resumo" && (
                <Charts
                  responses={filtered}
                  selected={answerFilter}
                  onSelect={(q, option) =>
                    setAnswerFilter(
                      answerFilter?.q === q && answerFilter.option === option
                        ? null
                        : { q, option },
                    )
                  }
                />
              )}
              {tab === "abertas" && (
                <OpenAnswers responses={filtered} onOpen={setOpen} />
              )}
              {tab === "respostas" && (
                <ResponseList responses={filtered} onOpen={setOpen} />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <ResponseDetail
        response={open}
        onClose={() => setOpen(null)}
        onUnauthorized={onLogout}
        onDeleted={(id) => {
          setResponses((list) => list?.filter((r) => r.id !== id) ?? list);
          setOpen(null);
          setToast("Resposta excluída");
        }}
      />
      <AnimatePresence>
        {toast && (
          <motion.div
            className="ad-toast"
            role="status"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={spring}
          >
            <CheckCircle2 size={18} aria-hidden /> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      className="ad-icon"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      whileTap={{ scale: 0.9 }}
    >
      {children}
    </motion.button>
  );
}

function Tile({
  label,
  value,
  hint,
  accent,
  delay,
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent: "blue" | "yellow" | "mint" | "red";
  delay: number;
}) {
  return (
    <motion.div
      className={`ad-tile ad-tile-${accent}`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...spring, delay: 0.05 + delay * 0.05 }}
    >
      <span className="ad-tile-label">{label}</span>
      <strong className="ad-tile-value">{value}</strong>
      {hint && <span className="ad-tile-hint">{hint}</span>}
    </motion.div>
  );
}

function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="ad-fgroup">
      <span>{label}</span>
      {children}
    </div>
  );
}

function Pills<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: readonly (readonly [T, string])[];
}) {
  return (
    <div className="ad-pills" role="radiogroup">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          className={value === v ? "is-on" : ""}
          onClick={() => onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Empty({
  text,
  action,
}: {
  text: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <motion.div
      className="ad-empty"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <BrandDots />
      <p>{text}</p>
      {action && (
        <button type="button" className="nl-link" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </motion.div>
  );
}

/* ---------- Gráficos ---------- */

// Opções vêm da melhor para a pior; a cor acompanha essa ordem.
const SCALE = ["#087b98", "#00aad0", "#9cccaa", "#f3cc62", "#ed8881"];
function optionColor(q: ChoiceQuestion, index: number) {
  if (q.options[index] === "Não sei avaliar") return "#b9c6c5";
  const n = q.options.filter((o) => o !== "Não sei avaliar").length;
  if (n <= 1) return SCALE[0];
  const pos = Math.round((index / (n - 1)) * (SCALE.length - 1));
  return SCALE[pos];
}

function Charts({
  responses,
  selected,
  onSelect,
}: {
  responses: StoredResponse[];
  selected: { q: string; option: string } | null;
  onSelect: (q: string, option: string) => void;
}) {
  return (
    <div className="ad-charts">
      <p className="ad-help">
        Toque em uma barra para ver só quem escolheu aquela opção.
      </p>
      {SECTIONS.filter((s) => s.questions.some((q) => q.kind === "choice")).map(
        (section, si) => (
          <section key={section.id} className="ad-section">
            <h2 className="ad-section-title">
              <span>Seção {si + 1}</span> {section.title}
            </h2>
            {section.questions
              .filter((q): q is ChoiceQuestion => q.kind === "choice")
              .map((q, qi) => {
                const counts = q.options.map(
                  (o) => responses.filter((r) => r.answers[q.id] === o).length,
                );
                const answered = counts.reduce((a, b) => a + b, 0);
                const max = Math.max(1, ...counts);
                return (
                  <motion.article
                    key={q.id}
                    className="ad-card"
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ ...spring, delay: qi * 0.04 }}
                  >
                    <header className="ad-card-head">
                      <span className="ad-qn">{QUESTION_NUMBER[q.id]}</span>
                      <h3>{q.title}</h3>
                    </header>
                    <ul className="ad-bars">
                      {q.options.map((option, i) => {
                        const pct = answered ? (counts[i] / answered) * 100 : 0;
                        const isSel =
                          selected?.q === q.id && selected.option === option;
                        return (
                          <li key={option}>
                            <button
                              type="button"
                              className={`ad-bar ${isSel ? "is-selected" : ""} ${selected?.q === q.id && !isSel ? "is-dim" : ""}`}
                              onClick={() => onSelect(q.id, option)}
                              aria-pressed={isSel}
                              aria-label={`${option}: ${counts[i]} respostas, ${Math.round(pct)}%`}
                            >
                              <span className="ad-bar-top">
                                <span className="ad-bar-label">{option}</span>
                                <span className="ad-bar-num">
                                  <strong>{counts[i]}</strong> {Math.round(pct)}
                                  %
                                </span>
                              </span>
                              <span className="ad-bar-track">
                                <motion.span
                                  className="ad-bar-fill"
                                  style={{ background: optionColor(q, i) }}
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX: counts[i] / max }}
                                  transition={{
                                    type: "spring",
                                    stiffness: 120,
                                    damping: 22,
                                    delay: 0.1 + i * 0.05,
                                  }}
                                />
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <footer className="ad-card-foot">
                      {answered} respostas
                    </footer>
                  </motion.article>
                );
              })}
          </section>
        ),
      )}
    </div>
  );
}

/* ---------- Respostas abertas ---------- */

function OpenAnswers({
  responses,
  onOpen,
}: {
  responses: StoredResponse[];
  onOpen: (r: StoredResponse) => void;
}) {
  const [question, setQuestion] = useState(TEXTS[0].id);
  const items = responses.filter((r) => r.answers[question]?.trim());
  const listRef = useRef<HTMLDivElement>(null);
  return (
    <div className="ad-open">
      <div className="ad-qpick" role="tablist" aria-label="Pergunta aberta">
        {TEXTS.map((q) => {
          const count = responses.filter((r) => r.answers[q.id]?.trim()).length;
          return (
            <button
              key={q.id}
              type="button"
              role="tab"
              aria-selected={question === q.id}
              className={question === q.id ? "is-on" : ""}
              onClick={() => {
                setQuestion(q.id);
                listRef.current?.scrollIntoView({ block: "nearest" });
              }}
            >
              <strong>P{QUESTION_NUMBER[q.id]}</strong>
              <span>{count}</span>
            </button>
          );
        })}
      </div>
      <motion.h2
        key={question}
        className="ad-open-title"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <span className="ad-qn">{QUESTION_NUMBER[question]}</span>
        {QUESTIONS.find((q) => q.id === question)!.title}
      </motion.h2>
      <div ref={listRef} className="ad-quotes">
        {items.length === 0 ? (
          <Empty text="Ninguém respondeu esta pergunta com os filtros atuais." />
        ) : (
          items.map((r, i) => (
            <motion.button
              type="button"
              key={`${question}-${r.id}`}
              className="ad-quote"
              onClick={() => onOpen(r)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: Math.min(i, 10) * 0.035 }}
            >
              <p>{r.answers[question]}</p>
              <span className="ad-quote-meta">
                <Who r={r} /> · {formatDate(r.createdAt)}
              </span>
            </motion.button>
          ))
        )}
      </div>
    </div>
  );
}

function Who({ r }: { r: StoredResponse }) {
  return r.identity.anonymous ? (
    <span className="ad-who">
      <EyeOff size={13} aria-hidden /> Anônimo
    </span>
  ) : (
    <span className="ad-who is-named">
      <UserRound size={13} aria-hidden /> {r.identity.name}
    </span>
  );
}

/* ---------- Lista por pessoa ---------- */

function ResponseList({
  responses,
  onOpen,
}: {
  responses: StoredResponse[];
  onOpen: (r: StoredResponse) => void;
}) {
  const [limit, setLimit] = useState(30);
  return (
    <div className="ad-list">
      {responses.slice(0, limit).map((r, i) => {
        const word = r.answers.uma_palavra;
        return (
          <motion.button
            type="button"
            key={r.id}
            className="ad-row"
            onClick={() => onOpen(r)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...spring, delay: Math.min(i, 12) * 0.03 }}
          >
            <span className="ad-row-date">
              <strong>{dayFmt.format(new Date(r.createdAt))}</strong>
              <small>
                {new Date(r.createdAt).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </small>
            </span>
            <span className="ad-row-body">
              <Who r={r} />
              <span className="ad-row-main">
                {r.answers.experiencia_geral || "—"}
              </span>
              {word && <span className="ad-row-word">“{word}”</span>}
            </span>
          </motion.button>
        );
      })}
      {responses.length > limit && (
        <button
          type="button"
          className="nl-link ad-more"
          onClick={() => setLimit((l) => l + 30)}
        >
          Mostrar mais ({responses.length - limit})
        </button>
      )}
    </div>
  );
}

function ResponseDetail({
  response,
  onClose,
  onDeleted,
  onUnauthorized,
}: {
  response: StoredResponse | null;
  onClose: () => void;
  onDeleted: (id: string) => void;
  onUnauthorized: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  useEffect(() => {
    setConfirming(false);
    setDeleteError("");
  }, [response?.id]);

  async function remove() {
    if (!response) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await fetch(
        "/api/forms/responses?id=" + encodeURIComponent(response.id),
        { method: "DELETE", credentials: "same-origin" },
      );
      if (res.status === 401) return onUnauthorized();
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      // 404: já tinha sido excluída; basta tirar da tela.
      if (!res.ok && res.status !== 404)
        throw new Error(data.error || "Não foi possível excluir.");
      onDeleted(response.id);
    } catch (e) {
      setDeleteError((e as Error).message);
    } finally {
      setDeleting(false);
    }
  }

  useEffect(() => {
    if (!response) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [response, onClose]);

  return (
    <AnimatePresence>
      {response && (
        <>
          <motion.div
            className="ad-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="ad-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ad-drawer-title"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 38 }}
          >
            <div className="ad-drawer-head">
              <div>
                <h2 id="ad-drawer-title">
                  {response.identity.anonymous
                    ? "Resposta anônima"
                    : response.identity.name}
                </h2>
                <p>
                  {formatDate(response.createdAt)}
                  {response.durationSec
                    ? ` · ${Math.max(1, Math.round(response.durationSec / 60))} min`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                className="nl-icon-btn"
                onClick={onClose}
                aria-label="Fechar"
                autoFocus
              >
                <X size={18} aria-hidden />
              </button>
            </div>
            <div className="ad-drawer-body">
              {SECTIONS.map((s) => (
                <section key={s.id}>
                  <h3>{s.title}</h3>
                  <dl>
                    {s.questions.map((q) => (
                      <div key={q.id}>
                        <dt>
                          <span>{QUESTION_NUMBER[q.id]}</span> {q.title}
                        </dt>
                        <dd
                          className={response.answers[q.id] ? "" : "is-empty"}
                        >
                          {response.answers[q.id] || "Sem resposta"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
              <div className="ad-delete">
                <AnimatePresence mode="wait" initial={false}>
                  {!confirming ? (
                    <motion.button
                      key="ask"
                      type="button"
                      className="ad-delete-btn"
                      onClick={() => setConfirming(true)}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      whileTap={{ scale: 0.97 }}
                    >
                      <Trash2 size={16} aria-hidden /> Excluir esta resposta
                    </motion.button>
                  ) : (
                    <motion.div
                      key="confirm"
                      className="ad-delete-confirm"
                      role="alertdialog"
                      aria-labelledby="ad-delete-title"
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      transition={spring}
                    >
                      <p id="ad-delete-title">
                        <strong>Excluir definitivamente?</strong> A resposta
                        some do painel, dos gráficos e do CSV. Não dá para
                        desfazer.
                      </p>
                      {deleteError && (
                        <p className="nl-error-inline" role="alert">
                          {deleteError}
                        </p>
                      )}
                      <div className="ad-delete-actions">
                        <button
                          type="button"
                          className="ad-delete-cancel"
                          onClick={() => setConfirming(false)}
                          disabled={deleting}
                          autoFocus
                        >
                          Cancelar
                        </button>
                        <motion.button
                          type="button"
                          className="ad-delete-go"
                          onClick={remove}
                          disabled={deleting}
                          whileTap={{ scale: 0.96 }}
                        >
                          {deleting ? (
                            <Loader2
                              size={16}
                              className="nl-spin"
                              aria-hidden
                            />
                          ) : (
                            <Trash2 size={16} aria-hidden />
                          )}
                          {deleting ? "Excluindo…" : "Excluir"}
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/* ---------- Utilidades ---------- */

function normalize(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function exportCsv(responses: StoredResponse[]) {
  const header = [
    "Data",
    "Identificação",
    "Nome",
    ...QUESTIONS.map((q) => `${QUESTION_NUMBER[q.id]}. ${q.title}`),
    "Tempo (min)",
    "ID",
  ];
  const rows = responses.map((r) => [
    formatDate(r.createdAt),
    r.identity.anonymous ? "Anônimo" : "Com nome",
    r.identity.anonymous ? "" : r.identity.name,
    ...QUESTIONS.map((q) => r.answers[q.id] || ""),
    r.durationSec ? String(Math.max(1, Math.round(r.durationSec / 60))) : "",
    r.id,
  ]);
  // Ponto e vírgula + BOM: abre direto no Excel em português.
  const escape = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; // evita fórmulas no Excel
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv =
    "﻿" +
    [header, ...rows].map((row) => row.map(escape).join(";")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `pesquisa-satisfacao-nosso-lar-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
