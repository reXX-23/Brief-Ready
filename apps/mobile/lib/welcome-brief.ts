import { generateId, type Brief, type BriefQuestion } from '@repo/core';

const lessons = [
  [
    'Getting started',
    'Welcome to BriefReady',
    'A brief brings your project goal, audience, scope, and direction into one place. This welcome brief is a working example. Open any detail to edit it, or create your own brief using the plus button on the Briefs page.',
  ],
  [
    'Getting started',
    'Find and create your briefs',
    'Open the menu or swipe right from the left edge of a dashboard screen. Expand Briefs to see your two most recently edited briefs. All briefs opens your full list. Tap a title to open it, the three-dot menu to rename or duplicate it, or plus to create a new brief.',
  ],
  [
    'Your details',
    'Switch between Table and Cards',
    'Tap Modify to open the section settings sheet. Choose Table for compact rows with Detail, Notes, and Status columns. Swipe the table sideways to see the remaining columns. Choose Cards for a larger text preview with a colored label. Both views show the same saved details. View choices apply while this page is open.',
  ],
  [
    'Your details',
    'Edit, expand, and add details',
    'Tap a table detail or its notes to edit. Hold any table cell to open Detail options: edit, duplicate, change status, or delete. Deleting asks for confirmation and removes that detail with its notes and attachments. In Cards, tap the title or Edit details. Expand reveals the full answer. Add detail creates an item in the current section. Save with the orange button at the top of the sheet.',
  ],
  [
    'Your details',
    'Organize with sections, colors, and status',
    'Use Add section below the detail groups to create a named section and its first detail. In the detail editor, choose a section, a color, and a status. Changing the section moves the detail into that group. Colors set the label on a card. Draft, In progress, and Ready help you track work in the table. Set Ready yourself when the detail is complete.',
  ],
  [
    'Your details',
    'Attach images and save safely',
    'Use Attach image in the detail editor to choose a photo after granting permission. A detail supports up to four attachments. Remove an attachment using its close button. Save with the orange button. Close or swipe down to leave the sheet without saving edits.',
  ],
  [
    'Planning and sharing',
    'Start with an idea on Home',
    'Tap Ask BriefReady on Home to expand the composer. Enter your idea, optionally attach a text source, and use the orange button to prepare an application plan. Inside a plan, Brief details shows its outline and Customize chat lets you request changes. The planning workspace is labeled Demo.',
  ],
  [
    'Planning and sharing',
    'Preview and manage your work',
    'Preview at the top of the brief opens a bottom sheet with your details in tables. Tap a detail or its notes to open the editor. Save or close it to return to Preview. Export brief (.md) opens sharing when available. Tap the title or subtitle on the main brief page to edit directly with the keyboard; changes save when you finish editing. The three-dot menu on the Briefs page includes preview, rename, duplicate, and delete. Briefs are saved on this device; they are not automatically shared or synced.',
  ],
] as const;

export function createWelcomeBrief(): Brief {
  const questions: BriefQuestion[] = lessons.map(([section, label], index) => ({
    id: `welcome-${index + 1}`,
    section,
    label,
    hint: 'Try editing this example.',
    tone: index % 2 ? 'purple' : 'green',
    status: 'ready',
  }));
  return {
    id: generateId(),
    title: 'Welcome to BriefReady',
    templateName: 'Welcome guide',
    category: 'Guide',
    request:
      'Your guide to briefs, tables, cards, editing, planning, and preview. Try the controls with these example details.',
    createdAt: new Date().toISOString(),
    questions,
    answers: Object.fromEntries(
      questions.map((question, index) => [question.id, lessons[index]![2]])
    ),
  };
}
