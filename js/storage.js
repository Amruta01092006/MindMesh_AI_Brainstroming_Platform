/* ==========================================================================
   MindMesh Creative Studio — LocalStorage State, Drafts & Seed Sample
   ========================================================================== */

(function (global) {
  const STORAGE_KEY = 'mindmesh_creative_studio_v2';
  const { uid } = global.MindMeshUtils;

  function createSampleSession() {
    const now = Date.now();
    const hour = 3600 * 1000;
    const t1 = uid('thought');
    const t2 = uid('thought');
    const t3 = uid('thought');
    const t4 = uid('thought');
    const t5 = uid('thought');
    const p1 = uid('prob');
    const s1 = uid('sol');
    const s2 = uid('sol');

    return {
      id: uid('sess'),
      title: 'Sample Discovery: Commuter Micro-Frictions',
      mode: 'observations',
      favorite: true,
      savedToJournal: true,
      isSample: true,
      createdAt: now - 18 * hour,
      updatedAt: now - 4 * hour,
      thoughts: [
        {
          id: t1,
          text: 'People sprint for the bus only to wait 14 minutes because live ETA jumped from 2 min to 14 min.',
          color: 'butter',
          x: 44,
          y: 44,
          image: ''
        },
        {
          id: t2,
          text: 'Coffee shop right outside the station throws away leftover pastries at 9pm while late commuters look for quick food.',
          color: 'mint',
          x: 332,
          y: 52,
          image: ''
        },
        {
          id: t3,
          text: 'Headphones everywhere — nobody talks to neighbors even during 30-minute delays.',
          color: 'lavender',
          x: 626,
          y: 48,
          image: ''
        },
        {
          id: t4,
          text: 'Why do transit apps show arrival time of the vehicle, not whether there is actually space to board?',
          color: 'sky',
          x: 110,
          y: 256,
          image: ''
        },
        {
          id: t5,
          text: 'Rainy days turn every small curb puddle into a bottleneck at the crosswalk.',
          color: 'rose',
          x: 454,
          y: 262,
          image: ''
        }
      ],
      analysis: {
        generatedAt: now - 5 * hour,
        isDemo: true,
        providerLabel: 'Demo Mode',
        summary:
          'Demo Mode: Your observations point to a gap between transit telemetry (when a vehicle arrives) and lived commuter uncertainty (waiting comfort, crowding, and dead-time frustration).',
        themes: [
          {
            title: 'Blind-Spot Telemetry',
            description: 'Existing transit tools measure clock time rather than passenger capacity or wait quality.',
            thoughtIds: [t1, t4]
          },
          {
            title: 'Wasted Waiting-Zone Potential',
            description: 'Station perimeters have untapped local food and social energy during off-peak delays.',
            thoughtIds: [t2, t3]
          }
        ],
        unexpectedConnections: [
          {
            title: 'Crowding Data × Late-Night Bakery Surplus',
            description:
              'Combining unpredictable bus delays with nearby closing-time surplus turns dead waiting minutes into a micro-pickup ritual.',
            thoughtIds: [t1, t2]
          }
        ],
        contradictions: [
          {
            title: 'Hyper-Connected Yet Isolated',
            description: 'Commuters check real-time apps obsessively yet lack practical local context about crowding or nearby comfort.',
            thoughtIds: [t3, t4]
          }
        ],
        rootCauses: [
          'Transit feeds prioritize fleet scheduling metrics over rider decision-making.',
          'Local businesses and station operators rarely share real-time foot-traffic or delay context.'
        ],
        affectedPeople: [
          'Daily bus/rail commuters',
          'Shift workers travelling late evenings',
          'Small station-adjacent cafes'
        ],
        opportunities: [
          'Crowd-sourced boarding capacity signals',
          'Delay-triggered neighborhood surplus bundles'
        ],
        graph: {
          nodes: [
            { id: 'n_t1', label: 'ETA jumps 2→14m', kind: 'thought' },
            { id: 'n_t2', label: '9pm pastry surplus', kind: 'thought' },
            { id: 'n_t4', label: 'No crowding signal', kind: 'thought' },
            { id: 'n_th1', label: 'Uncertainty Gap', kind: 'theme' },
            { id: 'n_pr1', label: 'Unpredictable Wait & Boarding', kind: 'problem' }
          ],
          edges: [
            { from: 'n_t1', to: 'n_th1', label: 'creates' },
            { from: 'n_t4', to: 'n_th1', label: 'worsens' },
            { from: 'n_t2', to: 'n_pr1', label: 'wait-zone opportunity' },
            { from: 'n_th1', to: 'n_pr1', label: 'drives' }
          ]
        }
      },
      analysisHistory: [],
      problems: [
        {
          id: p1,
          selected: true,
          statement: 'Commuters lack reliable crowding and delay-duration signals needed to decide whether to wait, walk, or reroute.',
          rootCauses: 'Transit APIs expose GPS ETA without load estimates or historical reliability variance at specific stops.',
          peopleAffected: 'Daily public-transit riders, late-shift workers, and mobility-constrained travelers.',
          whyItMatters: 'Missed or over-full buses compound commute stress and push riders back toward single-occupancy cars.',
          existingLimitations: 'Official crowding sensors require expensive vehicle hardware upgrades that take years to roll out.',
          potentialOpportunities: 'Lightweight rider check-ins and stop-level micro-shelter/merchant perks during confirmed delays.',
          groundedObservations: [
            'Observed ETA jumping from 2 min to 14 min at bus stop',
            'Noticed apps omit boarding-space visibility'
          ],
          aiAssumptions: [
            'Assumes riders would tap a 1-second crowding check-in if it unlocks better predictions.',
            'Not market-validated: hardware load sensors may still be scarce on older routes.'
          ],
          alternatives: []
        }
      ],
      solutions: [
        {
          id: s1,
          name: 'RoomToBoard — Lightweight Rider Crowding Pulse',
          approach: 'Practical',
          isDemo: true,
          favorite: true,
          overview: 'A zero-friction 1-tap boarding pulse layered onto stop QR codes and transit widgets.',
          problemAddressed: 'Commuters cannot tell if an arriving bus already has standing-room only.',
          proposedSolution: 'Riders waiting or boarding tap "Seats / Standing / Packed" via NFC/QR or widget, decaying automatically after 4 stops.',
          workingMechanism: 'Stop-level time-decayed voting weighted by recent trip accuracy produces a simple green/amber/red capacity badge.',
          keyFeatures: [
            '1-tap NFC/QR check-in at bus shelter',
            'Confidence-weighted crowding badge',
            'Wait-or-walk alternative route nudge'
          ],
          targetUsers: 'Frequent urban bus & tram commuters.',
          feasibility: 'High — requires no fleet hardware, deployable as an open web widget.',
          challenges: 'Cold-start sparsity on low-ridership routes and potential prank taps.',
          uniqueness: 'Measures rider reality ("can I fit?") rather than vehicle schedule compliance.',
          refinements: []
        },
        {
          id: s2,
          name: 'DelayDrop — Transit-Triggered Local Surplus Window',
          approach: 'Unconventional',
          isDemo: true,
          favorite: false,
          overview: 'Turns confirmed transit delays (>10 min) into micro-offers from cafes within 150m of the stop.',
          problemAddressed: 'Dead waiting time at stops paired with predictable evening food surplus nearby.',
          proposedSolution: 'When a stop experiences an unexpected delay spike, nearby partner bakeries publish 15-minute pickup bundles.',
          workingMechanism: 'Watches GTFS-RT delay deltas; triggers opt-in SMS/web alerts for commuters waiting at that exact stop.',
          keyFeatures: [
            'Delay-delta trigger engine',
            '2-minute express pickup guarantee',
            'Zero-waste evening bundle pricing'
          ],
          targetUsers: 'Evening commuters and station-adjacent independent cafes.',
          feasibility: 'Medium — straightforward software, requires local merchant onboarding.',
          challenges: 'Commuters may fear missing an early-arriving bus while stepping inside a shop.',
          uniqueness: 'Reframes transit friction into hyper-local neighborhood commerce.',
          refinements: []
        }
      ]
    };
  }

  function defaultSettings() {
    return {
      aiMode: 'demo', // 'demo' (default) | 'ollama'
      ollamaEndpoint: 'http://localhost:11434',
      ollamaModel: ''
    };
  }

  function defaultState() {
    const sample = createSampleSession();
    return {
      version: 2,
      activeSessionId: sample.id,
      sessions: [sample],
      settings: defaultSettings()
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const init = defaultState();
        saveState(init);
        return init;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.sessions)) {
        const init = defaultState();
        saveState(init);
        return init;
      }
      const prev = parsed.settings || {};
      parsed.settings = {
        aiMode: prev.aiMode === 'ollama' ? 'ollama' : 'demo',
        ollamaEndpoint: prev.ollamaEndpoint || 'http://localhost:11434',
        ollamaModel: prev.ollamaModel || ''
      };
      return parsed;
    } catch {
      return defaultState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.error('[MindMesh Storage] Save failed:', err);
      global.MindMeshUtils?.showToast('LocalStorage is full — try removing large card images.', 'error');
      return false;
    }
  }

  function createBlankSession({ title = 'Untitled Discovery Session', mode = 'free', initialThought = '' } = {}) {
    const now = Date.now();
    const thoughts = initialThought
      ? [
          {
            id: uid('thought'),
            text: initialThought,
            color: 'lavender',
            x: 64,
            y: 56,
            image: ''
          }
        ]
      : [];

    return {
      id: uid('sess'),
      title,
      mode,
      favorite: false,
      savedToJournal: false,
      isSample: false,
      createdAt: now,
      updatedAt: now,
      thoughts,
      analysis: null,
      analysisHistory: [],
      problems: [],
      solutions: []
    };
  }

  global.MindMeshStorage = {
    loadState,
    saveState,
    createBlankSession,
    createSampleSession
  };
})(window);
