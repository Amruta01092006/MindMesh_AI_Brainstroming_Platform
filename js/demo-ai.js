/* ==========================================================================
   MindMesh Creative Studio — Context-Aware Demo Mode Engine (Default Mode)
   Works immediately with zero installation or external dependencies.
   Inspects the user's actual thought cards, keywords, and session mode to
   produce tailored simulated responses, always clearly labelled "Demo Mode".
   ========================================================================== */

(function (global) {
  const { uid } = global.MindMeshUtils;

  const STOPWORDS = new Set([
    'about', 'after', 'always', 'around', 'because', 'before', 'being', 'between',
    'could', 'every', 'first', 'from', 'have', 'into', 'just', 'like', 'make',
    'more', 'most', 'much', 'never', 'only', 'other', 'over', 'people', 'really',
    'should', 'some', 'such', 'than', 'that', 'their', 'them', 'then', 'there',
    'these', 'they', 'thing', 'things', 'this', 'those', 'through', 'time',
    'under', 'until', 'very', 'want', 'what', 'when', 'where', 'which', 'while',
    'with', 'would', 'your', 'dont', 'cant', 'wont'
  ]);

  const DOMAIN_PROFILES = [
    {
      name: 'Mobility & Commuting',
      keywords: ['bus', 'train', 'transit', 'commute', 'traffic', 'parking', 'walk', 'bike', 'stop', 'delay', 'route', 'station', 'crowd'],
      people: ['Daily commuters', 'Local travelers & pedestrians', 'Neighborhood transit/space operators'],
      rootCause: 'Real-time transit & street conditions change faster than static schedules or passive signage communicate.',
      limitation: 'Existing navigation apps optimize for vehicle ETA rather than lived human comfort, crowding, and micro-waits.'
    },
    {
      name: 'Food, Waste & Retail',
      keywords: ['food', 'coffee', 'cafe', 'café', 'bakery', 'pastry', 'receipt', 'receipts', 'paper', 'shop', 'store', 'waste', 'leftover', 'buy', 'price', 'expensive', 'grocery', 'kitchen'],
      people: ['Everyday shoppers & diners', 'Independent café / shop staff', 'Budget- or waste-conscious locals'],
      rootCause: 'Perishable inventory, paper receipts, and closing-time mismatches create avoidable waste between buyers and small merchants.',
      limitation: 'Point-of-sale tools handle transactions in isolation and rarely coordinate timing, surplus, or post-purchase clarity.'
    },
    {
      name: 'Learning, Work & Productivity',
      keywords: ['study', 'learn', 'student', 'work', 'meeting', 'focus', 'email', 'note', 'notes', 'task', 'deadline', 'expense', 'report', 'team', 'beginner', 'quit', 'skill', 'desk'],
      people: ['Students & self-directed learners', 'Knowledge workers & freelancers', 'Team leads or educators'],
      rootCause: 'Tools capture raw fragments without connecting context at the moment someone actually needs to decide or recall.',
      limitation: 'Most productivity apps add manual organizing overhead instead of reducing cognitive friction.'
    },
    {
      name: 'Health, Calm & Community',
      keywords: ['clinic', 'doctor', 'patient', 'patients', 'hospital', 'lobby', 'magazine', 'sleep', 'stress', 'noise', 'quiet', 'neighbor', 'community', 'lonely', 'talk', 'friend', 'elderly', 'care', 'park', 'public', 'safe'],
      people: ['Neighborhood residents', 'Visitors navigating unfamiliar shared spaces', 'Community organizers & caregivers'],
      rootCause: 'Shared physical environments rarely invite low-pressure coordination or transparent status cues.',
      limitation: 'Social platforms pull attention away from nearby physical spaces instead of enriching local connection.'
    }
  ];

  function summarizeCard(t, max = 44) {
    const clean = (t?.text || '').trim().replace(/\s+/g, ' ');
    return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
  }

  function extractKeywords(thoughts) {
    const counts = new Map();
    thoughts.forEach((t) => {
      const words = String(t.text || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
      words.forEach((w) => counts.set(w, (counts.get(w) || 0) + 1));
    });
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([word]) => word);
  }

  function detectDomain(thoughts) {
    const full = thoughts.map((t) => String(t.text || '').toLowerCase()).join(' ');
    let best = null;
    let bestScore = 0;
    DOMAIN_PROFILES.forEach((p) => {
      const score = p.keywords.reduce((acc, kw) => acc + (full.includes(kw) ? 1 : 0), 0);
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    });
    return best || {
      name: 'Everyday Systems & Human Friction',
      people: ['People directly experiencing the observed friction', 'Coordinators or builders trying to respond', 'Newcomers navigating the gap'],
      rootCause: 'Important context is scattered across separate moments, causing avoidable guesswork and wasted effort.',
      limitation: 'Current tools treat each symptom in isolation rather than connecting the surrounding human behaviors.'
    };
  }

  function pickPairedCards(thoughts) {
    if (thoughts.length <= 1) return [thoughts[0], thoughts[0]].filter(Boolean);
    // Prefer cards with lowest keyword overlap to surface an unexpected pairing
    let bestPair = [thoughts[0], thoughts[thoughts.length - 1]];
    let lowestOverlap = Infinity;
    for (let i = 0; i < thoughts.length; i++) {
      for (let j = i + 1; j < thoughts.length; j++) {
        const wordsA = new Set(String(thoughts[i].text || '').toLowerCase().split(/\W+/));
        const wordsB = String(thoughts[j].text || '').toLowerCase().split(/\W+/);
        const overlap = wordsB.filter((w) => w.length > 3 && wordsA.has(w)).length;
        if (overlap < lowestOverlap) {
          lowestOverlap = overlap;
          bestPair = [thoughts[i], thoughts[j]];
        }
      }
    }
    return bestPair;
  }

  function titleCase(str) {
    return String(str || '')
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(' ');
  }

  function demoConnect(session) {
    const thoughts = session.thoughts || [];
    const keywords = extractKeywords(thoughts);
    const domain = detectDomain(thoughts);
    const [pairA, pairB] = pickPairedCards(thoughts);
    const questions = thoughts.filter((t) => String(t.text || '').includes('?'));
    const first = thoughts[0] || { id: 't0', text: 'Your initial observation' };
    const mid = thoughts[Math.floor(thoughts.length / 2)] || first;
    const last = thoughts[thoughts.length - 1] || first;

    const kwLabel = keywords.length ? keywords.slice(0, 3).map(titleCase).join(' · ') : domain.name;
    const primaryKeyword = keywords[0] ? titleCase(keywords[0]) : 'Workflow';
    const secondaryKeyword = keywords[1] ? titleCase(keywords[1]) : 'Context';

    const analysis = {
      generatedAt: Date.now(),
      isDemo: true,
      providerLabel: 'Demo Mode',
      summary: `Demo Mode synthesis (${domain.name}): Across your ${thoughts.length} thought card${thoughts.length === 1 ? '' : 's'} in ${session.mode} mode, recurring tension centers on ${kwLabel}. Specifically, "${summarizeCard(first, 52)}" interacts with "${summarizeCard(last, 52)}" to expose a coordination and timing gap.`,
      themes: [
        {
          title: `${primaryKeyword} Friction & Missing Feedback`,
          description: `Links "${summarizeCard(first, 40)}" and "${summarizeCard(mid, 40)}" — people encounter friction right when timely cues or simpler capture would change their choice.`,
          thoughtIds: [first.id, mid.id].filter(Boolean)
        },
        {
          title: `${secondaryKeyword} Timing & Coordination Gap`,
          description: `Connects "${summarizeCard(last, 40)}" with ${questions.length ? `your question "${summarizeCard(questions[0], 38)}"` : 'your surrounding observations'} around underused resources or habits.`,
          thoughtIds: [last.id, questions[0]?.id || mid.id].filter(Boolean)
        }
      ],
      unexpectedConnections: [
        {
          title: `Bridge: "${summarizeCard(pairA, 28)}" × "${summarizeCard(pairB, 28)}"`,
          description: `Demo Mode creative collision: What if the friction inside "${summarizeCard(pairA, 34)}" acted as the exact trigger or input for solving "${summarizeCard(pairB, 34)}"?`,
          thoughtIds: [pairA?.id, pairB?.id].filter(Boolean)
        }
      ],
      contradictions: [
        {
          title: 'High Effort vs. Low Visibility',
          description: `People spend real effort dealing with "${summarizeCard(first, 40)}", yet the surrounding environment ("${summarizeCard(last, 40)}") loses value or clarity anyway.`,
          thoughtIds: [first.id, last.id].filter(Boolean)
        }
      ],
      rootCauses: [
        domain.rootCause,
        `Information around ${keywords.slice(0, 2).join(' and ') || 'the situation'} stays fragmented across separate moments instead of meeting people at the point of action.`
      ],
      affectedPeople: domain.people,
      opportunities: [
        `Zero-friction micro-capture or live status signal around ${primaryKeyword.toLowerCase()}`,
        `Turning wasted moments or overlooked handoffs into a lightweight shared ritual`
      ],
      graph: {
        nodes: [
          ...thoughts.slice(0, 4).map((t, i) => ({
            id: `dt_${i}`,
            label: summarizeCard(t, 23),
            kind: 'thought'
          })),
          { id: 'd_theme_1', label: `${primaryKeyword} Friction`, kind: 'theme' },
          { id: 'd_theme_2', label: `${secondaryKeyword} Gap`, kind: 'theme' },
          { id: 'd_prob', label: `${domain.name.split('&')[0].trim()} Problem`, kind: 'problem' }
        ],
        edges: [
          ...thoughts.slice(0, 2).map((_, i) => ({
            from: `dt_${i}`,
            to: 'd_theme_1',
            label: 'signals'
          })),
          ...thoughts.slice(2, 4).map((_, i) => ({
            from: `dt_${i + 2}`,
            to: 'd_theme_2',
            label: 'points to'
          })),
          { from: 'd_theme_1', to: 'd_prob', label: 'drives' },
          { from: 'd_theme_2', to: 'd_prob', label: 'compounds' }
        ]
      }
    };

    const problems = [
      {
        id: uid('prob'),
        selected: true,
        statement: `People dealing with "${summarizeCard(first, 56)}" lack a timely, low-effort way to align it with "${summarizeCard(last, 46)}".`,
        rootCauses: domain.rootCause,
        peopleAffected: domain.people.join(', ') + '.',
        whyItMatters: `Small recurring friction around ${keywords.slice(0, 3).join(', ') || 'this routine'} quietly drains time, trust, and useful resources every day.`,
        existingLimitations: domain.limitation,
        potentialOpportunities: `Build a lightweight bridge connecting ${primaryKeyword.toLowerCase()} signals directly to the moment of decision.`,
        groundedObservations: thoughts.slice(0, 4).map((t) => `Thought card: "${summarizeCard(t, 72)}"`),
        aiAssumptions: [
          'Demo Mode hypothesis: Assumes participants prefer a 5-second cue or handoff over a full-featured app.',
          'Not yet validated — test these assumptions with 3–5 real people experiencing this situation.'
        ],
        alternatives: []
      }
    ];

    if (questions.length) {
      problems.push({
        id: uid('prob'),
        selected: false,
        statement: `Unanswered design question: ${summarizeCard(questions[0], 90)}`,
        rootCauses: 'Existing workflows inherit legacy defaults that were never reconsidered around modern user habits.',
        peopleAffected: domain.people[0] + ' and anyone maintaining the current workaround.',
        whyItMatters: 'Questioning the default rule often reveals a 10x simpler path than optimizing the old steps.',
        existingLimitations: 'Most alternatives copy existing conventions instead of removing the unnecessary step.',
        potentialOpportunities: 'Invert the assumption inside this question to test a radical simplification.',
        groundedObservations: [`Question card: "${summarizeCard(questions[0], 78)}"`],
        aiAssumptions: [
          'Demo Mode hypothesis: Assumes the constraint behind this question is cultural or software-based rather than legally fixed.'
        ],
        alternatives: []
      });
    }

    return { analysis, problems };
  }

  function demoUnexpectedConnections(session) {
    const thoughts = session.thoughts || [];
    const [a, b] = pickPairedCards(thoughts);
    const third = thoughts.find((t) => t.id !== a?.id && t.id !== b?.id) || b;

    return {
      isDemo: true,
      connections: [
        {
          title: `Demo Mode Collision: "${summarizeCard(a, 24)}" ↔ "${summarizeCard(b, 24)}"`,
          description: `What if the bottleneck or waste in "${summarizeCard(a, 42)}" automatically became the raw fuel or reward for "${summarizeCard(b, 42)}"?`,
          thoughtIds: [a?.id, b?.id].filter(Boolean)
        },
        ...(third && third.id !== b?.id
          ? [
              {
                title: `Hidden Angle: "${summarizeCard(b, 24)}" × "${summarizeCard(third, 24)}"`,
                description: `Combining "${summarizeCard(b, 38)}" with "${summarizeCard(third, 38)}" points toward a community or micro-ritual rather than a heavy tool.`,
                thoughtIds: [b.id, third.id]
              }
            ]
          : [])
      ]
    };
  }

  function demoAlternativeProblems(problem) {
    return {
      isDemo: true,
      alternatives: [
        {
          angle: 'Behavioral Reframing',
          statement: `Demo Mode: Instead of fixing "${summarizeCard({ text: problem.statement }, 46)}" after friction happens, reshape the 10-second decision right before it.`
        },
        {
          angle: 'Systemic / Incentive Reframing',
          statement: 'Demo Mode: The friction endures because the person paying the time cost has no direct signal back to the person controlling the setup.'
        },
        {
          angle: 'Constraint Inversion',
          statement: 'Demo Mode: What if the awkward gap or leftover moment is treated as the main opportunity rather than a defect to hide?'
        }
      ]
    };
  }

  function demoInnovate(session, focusProblem) {
    const thoughts = session.thoughts || [];
    const keywords = extractKeywords(thoughts);
    const domain = detectDomain(thoughts);
    const primary = keywords[0] ? titleCase(keywords[0]) : 'Signal';
    const secondary = keywords[1] ? titleCase(keywords[1]) : 'Context';
    const probText = focusProblem?.statement || `Core friction discovered across ${thoughts.length} thought cards`;

    return {
      isDemo: true,
      providerLabel: 'Demo Mode',
      solutions: [
        {
          id: uid('sol'),
          name: `${primary}Pulse — Zero-Friction Micro-Check`,
          approach: 'Practical',
          isDemo: true,
          favorite: false,
          overview: `Demo Mode concept: A 5-second practical capture and status layer tailored to ${domain.name.toLowerCase()}.`,
          problemAddressed: probText,
          proposedSolution: `Replace guesswork around ${primary.toLowerCase()} with a 1-tap instant cue shared at the exact physical or digital moment it happens.`,
          workingMechanism: `Participants scan or tap a lightweight card/link with 3 clear states; entries auto-expire after a short window so information stays fresh.`,
          keyFeatures: [
            `1-tap ${primary.toLowerCase()} status or capture`,
            'Automatic time-decay so stale noise disappears',
            'Works in a mobile browser with zero sign-up'
          ],
          targetUsers: domain.people[0],
          feasibility: 'High — can be prototyped as a single web page and QR sticker in a weekend.',
          challenges: 'Needs enough early participants at one spot so the board never feels empty.',
          uniqueness: 'Captures live ground truth in 3 seconds instead of asking users to maintain another complex app.',
          refinements: []
        },
        {
          id: uid('sol'),
          name: `${secondary}Lens — Context-Triggered Assistant`,
          approach: 'Technological',
          isDemo: true,
          favorite: false,
          overview: `Demo Mode concept: Automatically links ${primary.toLowerCase()} and ${secondary.toLowerCase()} cues before friction builds up.`,
          problemAddressed: probText,
          proposedSolution: `Lightweight local-first rules engine that watches timing anomalies and surfaces a calm "Act now vs. Skip" recommendation.`,
          workingMechanism: `Pairs simple threshold rules (time, location, or photo/OCR snap) with an instant structured summary and next-step nudge.`,
          keyFeatures: [
            'Smart timing & anomaly alert rules',
            'Instant structured summary from messy inputs',
            'Privacy-first local history'
          ],
          targetUsers: `${domain.people[0]} and repeat power users`,
          feasibility: 'Medium — straightforward software architecture; accuracy depends on clean input triggers.',
          challenges: 'Over-notifying users causes alert fatigue; false positives break trust quickly.',
          uniqueness: 'Focuses on timing the right micro-decision rather than building another dashboard.',
          refinements: []
        },
        {
          id: uid('sol'),
          name: `FlipWindow — Friction-to-Value Swap`,
          approach: 'Unconventional',
          isDemo: true,
          favorite: false,
          overview: `Demo Mode concept: Turns the exact bottleneck noted in your cards into a spontaneous value exchange.`,
          problemAddressed: probText,
          proposedSolution: `Whenever a delay, surplus, or friction window occurs, unlock a time-boxed micro-offer or peer swap right nearby.`,
          workingMechanism: `A simple trigger posts a 15-minute local window linking people experiencing the friction with nearby unused capacity.`,
          keyFeatures: [
            'Bottleneck-triggered 15-minute windows',
            'Zero-waste resource or time matching',
            'Opt-in neighborhood partner tags'
          ],
          targetUsers: `${domain.people[0]} + nearby local spaces/merchants`,
          feasibility: 'Medium — lightweight tech, main work is testing with 2–3 pilot partners.',
          challenges: 'Coordinating unpredictable spikes requires fast, simple partner confirmation.',
          uniqueness: 'Monetizes or enriches the frustrating moment itself instead of only measuring it.',
          refinements: []
        },
        {
          id: uid('sol'),
          name: `${primary}Commons — Peer Steward Board`,
          approach: 'Community-based',
          isDemo: true,
          favorite: false,
          overview: `Demo Mode concept: A shared community board where regulars verify conditions and trade practical workarounds.`,
          problemAddressed: probText,
          proposedSolution: `Empower frequent participants to post 1-line verified tips, shortcuts, and shared alerts for everyone else nearby.`,
          workingMechanism: `Rotating trusted stewards post quick verified cards; peers confirm accuracy with a single tap.`,
          keyFeatures: [
            'Community-verified status cards',
            'Local tip & workaround library',
            'Lightweight steward recognition'
          ],
          targetUsers: 'Recurring local groups and newcomers facing the same everyday obstacle.',
          feasibility: 'High — minimal technical overhead, relies on clear social norms.',
          challenges: 'Keeping participation warm after the initial curiosity fades.',
          uniqueness: 'Builds mutual trust and local agency alongside practical problem-solving.',
          refinements: []
        }
      ]
    };
  }

  function demoRefine({ session, solution, actionId, actionLabel, userMessage, partnerSolution }) {
    const label = actionLabel || 'Refinement';
    const thoughtsCount = (session?.thoughts || []).length;
    let body = '';

    if (actionId === 'challenge') {
      body = `1. Hidden Assumption: "${solution.name}" assumes users will change their habit right when friction hits (${solution.challenges || 'cold-start adoption'}).\n2. Weakest Link: If the first 3 users see no immediate payoff, retention drops to zero.\n3. Stress-Test Experiment: Run a 48-hour manual concierge test (using paper cards or a simple group chat) before writing automation.`;
    } else if (actionId === 'reduce_cost') {
      body = `• Strip Custom Infrastructure: Launch using static QR codes + a single-page web form instead of native apps or accounts.\n• Manual-First Backend: Validate demand for 1 week with manual updates from 1 location before automating.\n• Target Pilot Budget: Near-zero software cost; test with 10 real users in one neighborhood or team.`;
    } else if (actionId === 'combine' && partnerSolution) {
      body = `Hybrid Concept — "${solution.name}" × "${partnerSolution.name}":\n• Keep the core trigger from ${solution.name} (${solution.proposedSolution}).\n• Layer in ${partnerSolution.name}'s unique twist (${partnerSolution.uniqueness}).\n• Result: A two-sided loop where practical daily utility feeds an unexpected local reward.\n• New Risk to Watch: Keep the combined UI to a single action so scope doesn't double.`;
    } else if (actionId === 'prototype_roadmap') {
      body = `4-Step Prototype Roadmap:\n1. Day 1 — Storyboard the exact 30-second moment from your ${thoughtsCount} canvas card(s).\n2. Day 2 — Build a clickable or static 1-screen test (no login, 1 core button).\n3. Days 3–4 — Put it in front of 5 target users (${solution.targetUsers}) and watch where they hesitate.\n4. Day 5 — Keep only the step people actually used and cut everything else.`;
    } else if (actionId === 'identify_risks') {
      body = `Top 3 Risks:\n• Adoption Friction: Users ignore extra steps when rushed or distracted.\n• Data Staleness: Outdated or inaccurate updates erode trust faster than having no tool.\n• Incentive Misalignment: Make sure whoever contributes info also benefits immediately.`;
    } else if (actionId === 'suggest_tech') {
      body = `Pragmatic Stack Suggestion:\n• Frontend: Lightweight PWA (HTML/CSS/JS) with offline caching and QR/NFC deep links.\n• Data & Sync: Simple time-expiring state store or local-first JSON sync.\n• Optional Intelligence: Local Ollama model for summarizing unstructured user notes privately.`;
    } else if (actionId === 'think_differently') {
      body = `Lateral Reversal:\nInstead of helping individuals cope with "${solution.problemAddressed}", what if "${solution.name}" worked upstream for the organizer/venue so the friction never reaches the user in the first place?`;
    } else if (actionId === 'more_innovative') {
      body = `Bold Upgrade:\nAdd a "surprise multiplier" — let every solved micro-friction unlock a visible collective milestone (e.g., neighborhood map, shared perk, or zero-waste counter) so participation feels rewarding rather than clinical.`;
    } else {
      body = `Exploring your note ("${userMessage}"):\n• Anchor back to the core mechanism: ${solution.workingMechanism}\n• Next concrete move: Test whether "${userMessage}" removes a step for ${solution.targetUsers} rather than adding configuration.`;
    }

    return {
      isDemo: true,
      reply: `[Demo Mode — ${label}]\n\n${body}\n\n(Simulated Demo Mode response based on your session. Enable Local AI via Ollama in Settings anytime for live model reasoning.)`
    };
  }

  global.MindMeshDemoAI = {
    demoConnect,
    demoUnexpectedConnections,
    demoAlternativeProblems,
    demoInnovate,
    demoRefine
  };
})(window);
