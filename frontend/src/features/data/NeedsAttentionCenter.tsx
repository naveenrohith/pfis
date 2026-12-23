import { CheckCircle2 } from 'lucide-react';
import { Section } from '@/components/system/PageHeader';
import { SectionSkeleton } from '@/components/ui/Skeleton';
import { AttentionList } from '@/features/attention/AttentionList';
import { useAttentionItems } from '@/features/attention/useAttentionItems';

export function NeedsAttentionCenter({
  running,
  gmailConnectUrl,
  runSync,
  onNavigate,
}: {
  running: boolean;
  gmailConnectUrl: string | null;
  runSync: () => void;
  onNavigate: (target: string) => void;
}) {
  const { items, loading } = useAttentionItems({ gmailConnectUrl });

  if (loading && items.length === 0) {
    return <SectionSkeleton label="items that need attention" rows={2} />;
  }

  return (
    <Section
      id="needs-attention"
      title="Needs attention"
      action={
        items.length ? (
          <span className="text-sm text-muted-foreground">{items.length} to review</span>
        ) : null
      }
    >
      {items.length ? (
        <div className="rounded-xl border border-border bg-card px-4">
          <AttentionList
            items={items}
            running={running}
            onSync={runSync}
            onNavigate={onNavigate}
          />
        </div>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-success" />
          Everything is up to date.
        </p>
      )}
    </Section>
  );
}
