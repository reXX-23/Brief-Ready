import { applyPlanningSession } from '@/lib/planning/plan-brief';
import type { VersionedBrief } from '@/lib/api/workspaces';
import { useBriefPlanner } from '@/hooks/use-brief-planner';
import { useWorkspace } from '@/store/workspace-store';
import { BriefChatDock } from './BriefChatDock';

export function BriefAssistant({ brief }: { brief: VersionedBrief }) {
  const { cloudId, updateBrief, cloudError, workspace, canEdit } = useWorkspace();
  const planner = useBriefPlanner(brief, cloudId || '', (session) =>
    updateBrief(brief.id, (current) => applyPlanningSession(current, session))
  );
  if (!canEdit || !workspace.briefs.some((item) => item.id === brief.id)) return null;
  return (
    <BriefChatDock
      title={brief.title}
      messages={planner.session.messages}
      ready={planner.session.status === 'ready'}
      busy={planner.chatPending}
      error={planner.chatError || planner.saveError || cloudError}
      onSend={(text) => void planner.send(text)}
      onRetry={planner.chatError ? planner.retryChat : planner.retrySave}
      onStop={planner.stop}
    />
  );
}
