// Definição única do questionário de satisfação.
// Usada pela página /forms, pelo painel /forms/admin e pela validação da API.
// Os textos são os enviados pela clínica. A numeração original pulava de 8
// para 11; aqui a numeração é sequencial e gerada pela ordem das perguntas.

export type ChoiceQuestion = {
  id: string;
  kind: "choice";
  title: string;
  options: string[];
};
export type TextQuestion = {
  id: string;
  kind: "text" | "short";
  title: string;
  hint?: string;
  placeholder?: string;
};
export type Question = ChoiceQuestion | TextQuestion;
export type Section = {
  id: string;
  title: string;
  questions: Question[];
};

const FREQUENCIA = [
  "Sempre",
  "Na maioria das vezes",
  "Às vezes",
  "Raramente",
  "Nunca",
];

export const SURVEY_TITLE = "Pesquisa de satisfação";

export const SURVEY_INTRO =
  "Queremos conhecer sua experiência com a Clínica Nosso Lar ao longo deste ano. Este questionário tem como objetivo compreender o que estamos fazendo bem, identificar oportunidades de melhoria e conhecer suas expectativas para o próximo ano.";
export const SURVEY_INTRO_CTA =
  "Sua participação é muito importante! Responda com sinceridade. O questionário é anônimo e suas respostas serão utilizadas para orientar melhorias na clínica.";

export const SURVEY_THANKS = [
  "Muito obrigada por compartilhar sua experiência conosco!",
  "Acreditamos que uma clínica melhor é construída também por meio da escuta das famílias. Sua opinião faz parte dessa construção.",
];
export const SURVEY_SIGNATURE =
  "Clínica Nosso Lar – Qualidade e humanidade em cada cuidado.";

export const SECTIONS: Section[] = [
  {
    id: "experiencia",
    title: "Sobre sua experiência na clínica",
    questions: [
      {
        id: "experiencia_geral",
        kind: "choice",
        title:
          "Como você avalia sua experiência geral com a Clínica Nosso Lar neste ano?",
        options: [
          "Muito satisfatória",
          "Satisfatória",
          "Regular",
          "Pouco satisfatória",
          "Insatisfatória",
        ],
      },
      {
        id: "acolhimento_inicial",
        kind: "choice",
        title:
          "Como você avalia o acolhimento recebido desde o primeiro contato com a clínica?",
        options: ["Excelente", "Bom", "Regular", "Ruim", "Precisa melhorar"],
      },
      {
        id: "respeito_familia",
        kind: "choice",
        title:
          "Você sente que sua família é tratada com respeito, atenção e cuidado pela equipe?",
        options: FREQUENCIA,
      },
      {
        id: "comunicacao",
        kind: "choice",
        title: "Como você avalia a comunicação entre a clínica e a família?",
        options: ["Excelente", "Boa", "Regular", "Precisa melhorar"],
      },
    ],
  },
  {
    id: "atendimentos",
    title: "Sobre os atendimentos e o desenvolvimento do seu filho",
    questions: [
      {
        id: "evolucao",
        kind: "choice",
        title:
          "Ao longo deste ano, você percebeu evoluções no desenvolvimento do seu filho?",
        options: [
          "Sim, muitas evoluções",
          "Sim, algumas evoluções",
          "Poucas evoluções",
          "Não percebi mudanças",
          "Não sei avaliar",
        ],
      },
      {
        id: "escuta_profissionais",
        kind: "choice",
        title:
          "Você sente que suas dúvidas, preocupações e observações sobre seu filho são ouvidas e consideradas pelos profissionais?",
        options: FREQUENCIA,
      },
      {
        id: "confianca",
        kind: "choice",
        title:
          "Você sente confiança no trabalho desenvolvido pelos profissionais que acompanham seu filho?",
        options: [
          "Sim, totalmente",
          "Na maioria das vezes",
          "Parcialmente",
          "Não",
        ],
      },
    ],
  },
  {
    id: "acolhimento",
    title: "Sobre o acolhimento das famílias",
    questions: [
      {
        id: "equipe_acolhimento",
        kind: "choice",
        title:
          "Você se sente acolhida e à vontade para conversar com a equipe de acolhimento quando precisa?",
        options: FREQUENCIA,
      },
    ],
  },
  {
    id: "opiniao",
    title: "Sua opinião é muito importante!",
    questions: [
      {
        id: "o_que_gosta",
        kind: "text",
        title:
          "O que você mais gosta na Clínica Nosso Lar e acredita que devemos continuar fazendo?",
        placeholder: "Escreva com suas palavras…",
      },
      {
        id: "o_que_melhorar",
        kind: "text",
        title: "Existe algo que você considera que a clínica precisa melhorar?",
        hint: "Pode ser relacionado aos atendimentos, à comunicação, à organização, à estrutura ou ao acolhimento.",
        placeholder: "Conte o que poderia ser diferente…",
      },
      {
        id: "sugestao_mudanca",
        kind: "text",
        title:
          "Se você pudesse sugerir uma mudança para tornar a experiência da sua família melhor, qual seria?",
        placeholder: "Sua sugestão…",
      },
      {
        id: "mais_acolhida",
        kind: "text",
        title:
          "O que faria você se sentir ainda mais acolhida e cuidada pela Clínica Nosso Lar?",
        placeholder: "Escreva com suas palavras…",
      },
    ],
  },
  {
    id: "futuro",
    title: "Olhando para o futuro",
    questions: [
      {
        id: "uma_palavra",
        kind: "short",
        title:
          "Em uma palavra ou frase, como você descreveria sua experiência com a Clínica Nosso Lar neste ano?",
        placeholder: "Ex.: acolhimento",
      },
      {
        id: "comentario_final",
        kind: "text",
        title:
          "Gostaria de deixar algum comentário, sugestão, elogio ou observação que não foi contemplado nas perguntas anteriores?",
        placeholder: "Fique à vontade…",
      },
    ],
  },
];

export const QUESTIONS: Question[] = SECTIONS.flatMap((s) => s.questions);
export const QUESTION_NUMBER: Record<string, number> = Object.fromEntries(
  QUESTIONS.map((q, i) => [q.id, i + 1]),
);
export const SECTION_OF: Record<string, { index: number; section: Section }> =
  Object.fromEntries(
    SECTIONS.flatMap((section, index) =>
      section.questions.map((q) => [q.id, { index, section }]),
    ),
  );

export const LIMITS = { name: 80, short: 140, text: 2000 } as const;

export type Identity = { anonymous: boolean; name?: string };
export type SurveySubmission = {
  identity: Identity;
  answers: Record<string, string>;
  durationSec?: number;
  website?: string; // honeypot: precisa ficar vazio
};
export type StoredResponse = {
  id: string;
  createdAt: string;
  identity: Identity;
  answers: Record<string, string>;
  durationSec?: number;
  v: 1;
};

const clean = (value: unknown, max: number) =>
  typeof value === "string"
    ? value
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
        .trim()
        .slice(0, max)
    : "";

/** Valida e normaliza uma resposta. Retorna uma mensagem de erro em português ou os dados limpos. */
export function validateSubmission(
  input: unknown,
):
  | { ok: true; value: Omit<StoredResponse, "id" | "createdAt" | "v"> }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object")
    return { ok: false, error: "Resposta inválida." };
  const body = input as Partial<SurveySubmission>;
  if (body.website) return { ok: false, error: "Resposta inválida." };

  let identity: Identity = { anonymous: true };
  const rawIdentity = body.identity as
    Partial<{ anonymous: boolean; name: string }> | undefined;
  if (rawIdentity && rawIdentity.anonymous === false) {
    const name = clean(rawIdentity.name, LIMITS.name);
    if (!name)
      return {
        ok: false,
        error: "Informe seu nome ou escolha responder como anônimo.",
      };
    identity = { anonymous: false, name };
  }

  const rawAnswers = (
    body.answers && typeof body.answers === "object" ? body.answers : {}
  ) as Record<string, unknown>;
  const answers: Record<string, string> = {};
  for (const q of QUESTIONS) {
    const raw = rawAnswers[q.id];
    if (raw === undefined || raw === null || raw === "") continue;
    if (q.kind === "choice") {
      if (typeof raw !== "string" || !q.options.includes(raw))
        return {
          ok: false,
          error: `Opção inválida na pergunta ${QUESTION_NUMBER[q.id]}.`,
        };
      answers[q.id] = raw;
    } else {
      const text = clean(raw, q.kind === "short" ? LIMITS.short : LIMITS.text);
      if (text) answers[q.id] = text;
    }
  }
  const missing = QUESTIONS.filter(
    (q) => q.kind === "choice" && !answers[q.id],
  );
  if (missing.length)
    return {
      ok: false,
      error: `Responda à pergunta ${QUESTION_NUMBER[missing[0].id]}.`,
    };

  const duration = Number(body.durationSec);
  return {
    ok: true,
    value: {
      identity,
      answers,
      ...(Number.isFinite(duration) && duration > 0
        ? { durationSec: Math.min(Math.round(duration), 86400) }
        : {}),
    },
  };
}
