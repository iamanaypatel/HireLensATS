/**
 * Canonical skill normalization and deterministic alias matching.
 */

const SKILL_ALIAS_MAP: Record<string, string> = {
  // JavaScript / TypeScript ecosystem
  js: "javascript",
  "javascript (es6+)": "javascript",
  es6: "javascript",
  "es2015+": "javascript",
  ecmascript: "javascript",
  ts: "typescript",
  react: "react",
  reactjs: "react",
  "react.js": "react",
  "react js": "react",
  next: "nextjs",
  nextjs: "nextjs",
  "next.js": "nextjs",
  "next js": "nextjs",
  vue: "vue",
  vuejs: "vue",
  "vue.js": "vue",
  nuxt: "nuxtjs",
  nuxtjs: "nuxtjs",
  "nuxt.js": "nuxtjs",
  angular: "angular",
  angularjs: "angular",
  node: "nodejs",
  nodejs: "nodejs",
  "node.js": "nodejs",
  "node js": "nodejs",
  express: "expressjs",
  expressjs: "expressjs",
  "express.js": "expressjs",
  nest: "nestjs",
  nestjs: "nestjs",
  "nest.js": "nestjs",
  tailwind: "tailwindcss",
  tailwindcss: "tailwindcss",
  "tailwind css": "tailwindcss",
  html5: "html",
  css3: "css",
  redux: "redux",
  "redux toolkit": "redux",

  // Languages
  py: "python",
  python3: "python",
  "python 3": "python",
  golang: "go",
  "c plus plus": "c++",
  cpp: "c++",
  csharp: "c#",
  "c sharp": "c#",
  dotnet: ".net",
  "asp.net": ".net",
  "asp.net core": ".net",
  ruby: "ruby",
  ror: "ruby on rails",
  rails: "ruby on rails",

  // Databases & Data
  postgres: "postgresql",
  postgresql: "postgresql",
  "postgre sql": "postgresql",
  psql: "postgresql",
  mongo: "mongodb",
  mongodb: "mongodb",
  "mongo db": "mongodb",
  mysql: "mysql",
  "ms sql": "sql server",
  mssql: "sql server",
  "sql server": "sql server",
  sqlite: "sqlite",
  redis: "redis",
  elasticsearch: "elasticsearch",
  "elastic search": "elasticsearch",
  bigquery: "bigquery",
  "big query": "bigquery",
  snowflake: "snowflake",
  pgvector: "pgvector",
  prisma: "prisma",
  supabase: "supabase",
  firebase: "firebase",

  // Cloud & DevOps
  aws: "aws",
  "amazon web services": "aws",
  "amazon aws": "aws",
  gcp: "gcp",
  "google cloud": "gcp",
  "google cloud platform": "gcp",
  azure: "azure",
  "microsoft azure": "azure",
  k8s: "kubernetes",
  kubernetes: "kubernetes",
  docker: "docker",
  terraform: "terraform",
  tf: "terraform",
  cicd: "ci/cd",
  "ci cd": "ci/cd",
  "ci/cd": "ci/cd",
  "github actions": "github actions",
  gitlab: "gitlab ci",
  "gitlab ci": "gitlab ci",
  jenkins: "jenkins",
  linux: "linux",
  nginx: "nginx",
  vercel: "vercel",

  // APIs & Architecture
  rest: "rest api",
  "rest api": "rest api",
  "rest apis": "rest api",
  restful: "rest api",
  "restful api": "rest api",
  "restful apis": "rest api",
  graphql: "graphql",
  "graph ql": "graphql",
  grpc: "grpc",
  microservices: "microservices",
  "micro services": "microservices",
  websocket: "websockets",
  websockets: "websockets",

  // AI / ML / Data Science
  ml: "machine learning",
  "machine learning": "machine learning",
  dl: "deep learning",
  "deep learning": "deep learning",
  ai: "artificial intelligence",
  "artificial intelligence": "artificial intelligence",
  llm: "llms",
  llms: "llms",
  "large language models": "llms",
  genai: "generative ai",
  "gen ai": "generative ai",
  "generative ai": "generative ai",
  nlp: "nlp",
  "natural language processing": "nlp",
  cv: "computer vision",
  "computer vision": "computer vision",
  sklearn: "scikit-learn",
  "scikit learn": "scikit-learn",
  "scikit-learn": "scikit-learn",
  pytorch: "pytorch",
  tensorflow: "tensorflow",
  pandas: "pandas",
  numpy: "numpy",
  rag: "rag",
  langchain: "langchain",

  // Backend frameworks
  fastapi: "fastapi",
  "fast api": "fastapi",
  django: "django",
  flask: "flask",
  spring: "spring boot",
  "spring boot": "spring boot",
  springboot: "spring boot",

  // Testing & Tooling
  jest: "jest",
  cypress: "cypress",
  playwright: "playwright",
  pytest: "pytest",
  git: "git",
  github: "github",
  jira: "jira",
  figma: "figma",
  agile: "agile",
  scrum: "scrum",
};

const REVERSE_DISPLAY_CACHE = new Map<string, string>();

export function normalizeSkill(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[()[\]{},;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";
  return SKILL_ALIAS_MAP[cleaned] ?? cleaned;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function textContainsSkill(normalizedText: string, canonicalSkill: string): boolean {
  if (!normalizedText || !canonicalSkill) return false;
  // Single/two-letter skills can match false substrings; require strict boundaries.
  const pattern = new RegExp(
    `(?:^|[^a-z0-9+#.])${escapeRegex(canonicalSkill)}(?:$|[^a-z0-9+#.])`,
    "i"
  );
  return pattern.test(normalizedText);
}

function dedupeDisplaySkills(skills: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of skills) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const norm = normalizeSkill(trimmed);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    if (!REVERSE_DISPLAY_CACHE.has(norm)) {
      REVERSE_DISPLAY_CACHE.set(norm, trimmed);
    }
    result.push(trimmed);
  }
  return result;
}

export interface SkillMatchResult {
  matched_must_have: string[];
  missing_must_have: string[];
  matched_nice_to_have: string[];
  missing_nice_to_have: string[];
  /** Weighted ratio in [0, 1] (80% must-have, 20% nice-to-have). Null when JD lists no skills. */
  exact_skill_ratio: number | null;
}

export function matchSkills(options: {
  resumeSkills: string[];
  resumeText?: string | null;
  mustHaveSkills: string[];
  niceToHaveSkills?: string[];
}): SkillMatchResult {
  const canonicalResumeSkills = new Set<string>();
  for (const skill of options.resumeSkills) {
    const norm = normalizeSkill(skill);
    if (norm) canonicalResumeSkills.add(norm);
  }

  const normalizedRawText = (options.resumeText ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ");

  const mustHaveList = dedupeDisplaySkills(options.mustHaveSkills);
  const niceToHaveList = dedupeDisplaySkills(options.niceToHaveSkills ?? []);

  const hasSkill = (displaySkill: string): boolean => {
    const canonical = normalizeSkill(displaySkill);
    if (!canonical) return false;
    if (canonicalResumeSkills.has(canonical)) return true;

    // Check raw aliases pointing to the same canonical term inside resume text.
    if (normalizedRawText) {
      if (textContainsSkill(normalizedRawText, canonical)) return true;
      for (const [alias, target] of Object.entries(SKILL_ALIAS_MAP)) {
        if (target === canonical && alias.length >= 2) {
          if (textContainsSkill(normalizedRawText, alias)) return true;
        }
      }
      const rawLower = displaySkill.toLowerCase().trim();
      if (rawLower !== canonical && textContainsSkill(normalizedRawText, rawLower)) {
        return true;
      }
    }
    return false;
  };

  const matched_must_have: string[] = [];
  const missing_must_have: string[] = [];
  for (const skill of mustHaveList) {
    if (hasSkill(skill)) matched_must_have.push(skill);
    else missing_must_have.push(skill);
  }

  const matched_nice_to_have: string[] = [];
  const missing_nice_to_have: string[] = [];
  for (const skill of niceToHaveList) {
    if (hasSkill(skill)) matched_nice_to_have.push(skill);
    else missing_nice_to_have.push(skill);
  }

  let exact_skill_ratio: number | null = null;
  const hasMust = mustHaveList.length > 0;
  const hasNice = niceToHaveList.length > 0;

  if (hasMust && hasNice) {
    const mustRatio = matched_must_have.length / mustHaveList.length;
    const niceRatio = matched_nice_to_have.length / niceToHaveList.length;
    exact_skill_ratio = mustRatio * 0.8 + niceRatio * 0.2;
  } else if (hasMust) {
    exact_skill_ratio = matched_must_have.length / mustHaveList.length;
  } else if (hasNice) {
    exact_skill_ratio = matched_nice_to_have.length / niceToHaveList.length;
  }

  return {
    matched_must_have,
    missing_must_have,
    matched_nice_to_have,
    missing_nice_to_have,
    exact_skill_ratio,
  };
}
