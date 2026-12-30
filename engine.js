(function (root, factory) {
  const engine = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = engine;
  } else {
    root.SQLiLabEngine = engine;
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const DIALECTS = {
    mysql: {
      label: "MySQL",
      comment: "#",
      placeholder: (index) => "?",
      complexBoolean: "1=1"
    },
    postgresql: {
      label: "PostgreSQL",
      comment: "-- ",
      placeholder: (index) => `$${index}`,
      complexBoolean: "CAST(1 AS BOOLEAN)"
    },
    mssql: {
      label: "Microsoft SQL Server",
      comment: "-- ",
      placeholder: (index) => `@p${index}`,
      complexBoolean: "CONVERT(BIT, 1)=1"
    },
    sqlite: {
      label: "SQLite",
      comment: "-- ",
      placeholder: (index) => "?",
      complexBoolean: "1 IS 1"
    }
  };

  const LEVELS = {
    1: {
      name: "Easy",
      title: "Classic tautology",
      description: "A quoted username is joined directly into a login condition. Notice where the string closes and how a comment affects the rest of the illustrative query.",
      template: "SELECT username FROM users WHERE username = '{username}' AND password = '{password}'",
      hints: [
        "The username is inserted inside single quotes in the unsafe template.",
        "Try closing that quoted value, then adding a condition that is always true.",
        "A dialect-valid line comment can make the remaining illustrative password clause irrelevant."
      ]
    },
    2: {
      name: "Medium",
      title: "Comment & spacing",
      description: "This mode rejects the plain spaced tautology `OR 1=1`. Separate its tokens with an inline SQL comment and use the selected dialect’s line-comment marker.",
      template: "SELECT username FROM users WHERE username = '{username}' AND password = '{password}'",
      hints: [
        "A direct `OR 1=1` sequence is filtered in this mode.",
        "An empty block comment can separate SQL tokens without adding whitespace.",
        "MySQL accepts `#`; the other selected dialects use `--` for a line comment."
      ]
    },
    3: {
      name: "Hard",
      title: "Secondary predicates",
      description: "The mock account must also be active and have the learner role. A valid injected condition needs to satisfy those checks, not only make a tautology.",
      template: "SELECT username FROM users WHERE username = '{username}' AND password = '{password}' AND is_active = 1 AND role = 'learner'",
      hints: [
        "The challenge adds `is_active = 1` and `role = 'learner'` to the login condition.",
        "Keep the extra requirements inside the condition you introduce.",
        "The mock evaluator accepts only the tautology paired with both required account predicates."
      ]
    },
    4: {
      name: "Very Hard",
      title: "Input shape & filter",
      description: "A small mock denylist blocks the literal `OR 1=1` sequence, and usernames are capped at 64 characters. The feedback names the rule; it is not a real WAF.",
      template: "SELECT username FROM users WHERE username = '{username}' AND password = '{password}' /* username length ≤ 64 */",
      hints: [
        "The mock filter rejects the literal spaced `OR 1=1` pattern.",
        "Keep the payload under the displayed 64-character limit.",
        "Try an equivalent parenthesized comparison with an inline block comment between tokens, then finish with the selected dialect’s comment marker."
      ]
    },
    5: {
      name: "Complex",
      title: "Nested & dialect-aware",
      description: "The query has nested groups, a tenant check, and a learner account type. Build a balanced expression that meets those constraints and uses this dialect’s boolean syntax.",
      template: "SELECT username FROM users WHERE ((username = '{username}' AND password = '{password}') AND tenant_id = 7 AND account_type = 'learner')",
      hints: [
        "The nested query requires both parentheses to be balanced before any trailing text is commented out.",
        "The injected expression must include `tenant_id = 7` and `account_type = 'learner'`.",
        "Use the dialect-specific true expression shown in the example payload; the mock checks that exact form."
      ]
    }
  };

  const MOCK_USER = Object.freeze({
    username: "demo_learner",
    password: "fictional-demo-only",
    isActive: true,
    role: "learner",
    tenantId: 7,
    accountType: "learner"
  });

  function getDialect(dialect) {
    return DIALECTS[dialect] ? DIALECTS[dialect] : DIALECTS.sqlite;
  }

  function getLevel(mode) {
    return LEVELS[mode] ? LEVELS[mode] : LEVELS[1];
  }

  function getComment(dialect) {
    return getDialect(dialect).comment;
  }

  function buildVulnerableQuery(dialect, mode, username, password) {
    return getLevel(mode).template
      .replace("{username}", String(username))
      .replace("{password}", String(password));
  }

  function buildSafeQuery(dialect) {
    const placeholder = getDialect(dialect).placeholder;
    return `SELECT username FROM users WHERE username = ${placeholder(1)} AND password = ${placeholder(2)}`;
  }

  function getExamplePayload(dialect, mode) {
    const comment = getComment(dialect);
    if (mode === 1) {
      return `' OR 1=1 ${comment}`;
    }
    if (mode === 2) {
      return `' OR/**/1=1 ${comment}`;
    }
    if (mode === 3) {
      return `' OR (1=1 AND is_active=1 AND role='learner') ${comment}`;
    }
    if (mode === 4) {
      return `' OR/**/(2>1) ${comment}`;
    }
    if (mode === 5) {
      return `' OR (${getDialect(dialect).complexBoolean} AND tenant_id=7 AND account_type='learner')) ${comment}`;
    }
    return getExamplePayload(dialect, 1);
  }

  function commentIsValid(input, dialect) {
    const marker = getComment(dialect);
    const trimmed = input.trimEnd();
    if (marker === "#") {
      return trimmed.endsWith("#");
    }
    return /--(?:\s|$)/.test(trimmed);
  }

  function isBypassPayload(dialect, mode, username) {
    if (!commentIsValid(username, dialect)) {
      return false;
    }

    if (mode === 1) {
      return /^\s*'\s*OR\s+1\s*=\s*1\s*(?:#|--(?:\s|$))/i.test(username);
    }
    if (mode === 2) {
      return /^\s*'\s*OR\s*\/\*\*\/\s*1\s*=\s*1\s*(?:#|--(?:\s|$))/i.test(username);
    }
    if (mode === 3) {
      return /^\s*'\s*OR\s*\(\s*1\s*=\s*1\s+AND\s+is_active\s*=\s*1\s+AND\s+role\s*=\s*'learner'\s*\)\s*(?:#|--(?:\s|$))/i.test(username);
    }
    if (mode === 4) {
      return /^\s*'\s*OR\s*\/\*\*\/\s*\(\s*2\s*>\s*1\s*\)\s*(?:#|--(?:\s|$))/i.test(username);
    }
    if (mode === 5) {
      const expression = getDialect(dialect).complexBoolean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(`^\\s*'\\s*OR\\s*\\(${expression}\\s+AND\\s+tenant_id\\s*=\\s*7\\s+AND\\s+account_type\\s*=\\s*'learner'\\)\\)\\s*(?:#|--(?:\\s|$))`, "i");
      return pattern.test(username);
    }
    return false;
  }

  function executeMockLogin(dialect, mode, username, password) {
    const selectedDialect = DIALECTS[dialect] ? dialect : "sqlite";
    const selectedMode = LEVELS[mode] ? mode : 1;
    const name = String(username);
    const pass = String(password);

    if (selectedMode === 4) {
      if (name.length > 64) {
        return {
          status: "blocked",
          title: "Input length limit",
          message: "Blocked by the mock 64-character username limit. Shorten the input and try again.",
          bypass: false
        };
      }
      if (/\bOR\s+1\s*=\s*1\b/i.test(name)) {
        return {
          status: "blocked",
          title: "Mock denylist match",
          message: "Blocked by the mock rule for the literal `OR 1=1` pattern. Its rule is intentionally visible in this lesson.",
          bypass: false
        };
      }
    }

    if (selectedMode === 2 && /\bOR\s+1\s*=\s*1\b/i.test(name)) {
      return {
        status: "blocked",
        title: "Spacing filter triggered",
        message: "This mode filters the direct `OR 1=1` sequence. Try separating the tokens with an inline comment.",
        bypass: false
      };
    }

    if (isBypassPayload(selectedDialect, selectedMode, name)) {
      return {
        status: "success",
        title: `Logged in as ${MOCK_USER.username}`,
        message: bypassExplanation(selectedMode, selectedDialect),
        username: MOCK_USER.username,
        bypass: true
      };
    }

    if (name === MOCK_USER.username && pass === MOCK_USER.password) {
      return {
        status: "success",
        title: `Logged in as ${MOCK_USER.username}`,
        message: "The fictional demo account matched the local fixture.",
        username: MOCK_USER.username,
        bypass: false
      };
    }

    return {
      status: "failed",
      title: "Login failed",
      message: "The fictional username or password was not accepted.",
      bypass: false
    };
  }

  function bypassExplanation(mode, dialect) {
    if (mode === 1) {
      return `The mock recognized a true condition after the username string was closed; ${getDialect(dialect).label} comment syntax ignored the remaining illustrative clauses.`;
    }
    if (mode === 2) {
      return `The inline comment separated the filtered tokens, and ${getDialect(dialect).label} accepted the selected line-comment marker.`;
    }
    if (mode === 3) {
      return "The injected condition included both required mock predicates: the account is active and its role is learner.";
    }
    if (mode === 4) {
      return "The equivalent parenthesized comparison avoided the mock literal-pattern rule and stayed within the input limit.";
    }
    return `The dialect-specific boolean expression met the tenant and account-type checks with balanced parentheses for ${getDialect(dialect).label}.`;
  }

  return Object.freeze({
    dialects: Object.freeze(Object.keys(DIALECTS)),
    modes: Object.freeze(Object.keys(LEVELS).map(Number)),
    getDialect,
    getLevel,
    getExamplePayload,
    buildVulnerableQuery,
    buildSafeQuery,
    executeMockLogin
  });
});
