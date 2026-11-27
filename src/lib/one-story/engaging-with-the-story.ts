/**
 * Single source of truth for the Engaging with the Story reader guide.
 * Static editorial content — no database model.
 */

export type OneStoryEngageElementKey =
  | "lyrics"
  | "thought"
  | "scripture"
  | "reflection"
  | "response"
  | "my-response"
  | "prayer";

export type OneStoryEngageElement = {
  key: OneStoryEngageElementKey;
  /** Editorial display name, e.g. THE LYRICS */
  name: string;
  /** Short purpose line, e.g. Enter the story. */
  purpose: string;
  /** Full explanatory paragraph for the dedicated guide page. */
  body: string;
};

export const ONE_STORY_ENGAGE_PATH_SEGMENT = "engaging-with-the-story";

export const ONE_STORY_ENGAGE_GUIDE = {
  title: "Engaging with the Story",
  tagline: "More than something to read. Something to enter into.",
  introduction: [
    "Each ONE STORY devotion is intentionally structured to guide you from encountering truth to responding to it. The individual elements are not independent exercises, but interconnected movements designed to engage your imagination, understanding, heart and life.",
    "There is no need to hurry through them. Give yourself permission to linger, wrestle with what you discover, and return to what you do not yet understand.",
  ] as const,
  elements: [
    {
      key: "lyrics",
      name: "THE LYRICS",
      purpose: "Enter the story.",
      body: "Each devotion begins with a selection of lyrics from an original song tracing the unfolding biblical narrative. Poetry and music invite us to encounter familiar truths through unfamiliar expressions, awakening our imagination and helping us see beyond what familiarity may have caused us to overlook. Allow the imagery and language to draw you into the moment of the story being explored.",
    },
    {
      key: "thought",
      name: "THE THOUGHT",
      purpose: "Wrestle with the truth.",
      body: "The thought is intentionally crafted to express a profound theological truth in a concise and often unexpected way. It may challenge an assumption, present an apparent paradox, or invite you to consider something familiar from an entirely different perspective. Its meaning may not be immediately apparent. Resist the temptation to rush toward an explanation. Sit with it, question it, and consider what it might be revealing.",
    },
    {
      key: "scripture",
      name: "THE SCRIPTURE",
      purpose: "Discover the foundation.",
      body: "Three passages of Scripture provide the biblical foundation for the truth being explored. Rather than simply reading them as supporting references, consider how they illuminate one another and what they collectively reveal about God, humanity and His unfolding purposes. Scripture is the authority against which every thought and reflection must be examined.",
    },
    {
      key: "reflection",
      name: "THE REFLECTION",
      purpose: "Explore the implications.",
      body: "The reflection brings the thought and Scripture into conversation, exploring not only what a truth means but why it matters. Its purpose is not merely to increase your theological knowledge, but to examine how what God has revealed shapes your understanding of Him, yourself and the world in which you live.",
    },
    {
      key: "response",
      name: "THE RESPONSE",
      purpose: "Move from understanding to obedience.",
      body: "Truth is not given merely to be understood. It invites a response. This section presents questions and invitations that encourage you to examine your beliefs, attitudes and actions in light of what you have encountered. Consider what receiving this truth might look like in the ordinary circumstances of your life.",
    },
    {
      key: "my-response",
      name: "MY RESPONSE",
      purpose: "Make the journey personal.",
      body: "This is your space to reflect, wrestle, remember and respond. Record what you are discovering, questions that remain unanswered, convictions that are taking shape, or ways in which you sense the need to respond in obedience. Over time, these reflections can become a personal record of how your understanding of God and your relationship with Him are being shaped through Scripture.",
    },
    {
      key: "prayer",
      name: "THE PRAYER",
      purpose: "Respond to the One revealed.",
      body: "Each devotion concludes with a prayer rooted in the truth you have explored. It is offered not as a script you must repeat, but as a starting point for conversation with God. Make it your own, bringing before Him your gratitude, questions, struggles and desire to live in response to what He has revealed.",
    },
  ] as const satisfies readonly OneStoryEngageElement[],
  closingStatement:
    "The purpose is not simply to make your way through the story, but to allow the truth of the story to shape the way you live.",
  closingTagline: "One story. One day at a time.",
  metaTitle: "Engaging with the Story | ONE STORY",
  metaDescription:
    "Discover the purpose of each ONE STORY devotional element and learn how to engage with Scripture, wrestle with theological truth, reflect personally and respond in obedience.",
  homepage: {
    heading: "Engaging with the Story",
    body: "Every element of a ONE STORY devotion serves a purpose. Discover how the lyrics, thought, Scripture, reflection, response and prayer work together to guide you from encountering truth to living in response to it.",
    linkLabel: "Discover how to engage with each devotion",
  },
  welcomeEmail: {
    brandLine: "ONE STORY",
    kicker: "A Journey Through Scripture",
    heroLine: "Before our story began, His already was.",
    greeting: "Welcome to ONE STORY.",
    openingParagraphs: [
      "The Bible is not merely a collection of stories about God. It is one unfolding story in which we discover who God is, who we are, and how our existence finds its meaning in Him.",
      "Through original music, daily devotions, Scripture and personal reflection, we will journey through that narrative together, beginning before the foundations of the world and following the unfolding purposes of God throughout Scripture.",
      "The purpose of this journey is not simply to discover something new about the biblical narrative, but to encounter the One whose story gives meaning to our own.",
    ] as const,
    beforeYouBeginHeading: "Before you begin",
    beforeYouBeginBody:
      "Each devotion has been intentionally designed to invite you beyond simply reading. The lyrics draw you into the story, the thought challenges your understanding, Scripture grounds your discovery, and the reflection explores its implications. The response and prayer invite you to consider how what you have discovered might shape the way you live.",
    accountInvite:
      "You are also invited to create a free personal account, where you can record your reflections, preserve your journal and continue your journey across devices. An account is entirely optional.",
    paceNote: "There is no need to catch up with anyone else. Your journey begins at the beginning.",
    tagline: "One story. One day at a time.",
    closing: "Welcome to the journey.",
    /** Link into the full guide — do not duplicate element-by-element copy here. */
    linkLabel: "Engaging with the Story",
  },
  disclosure: {
    summaryLabel: "How to engage with this devotion",
    completeGuideLabel: "Explore the complete reader guide",
  },
} as const;

export type OneStoryEngageGuide = typeof ONE_STORY_ENGAGE_GUIDE;
