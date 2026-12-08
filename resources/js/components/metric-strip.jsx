import { cn } from '@/lib/utils';

const tones = {
    primary: 'bg-primary/10 text-primary',
    success: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    warning: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    danger: 'bg-destructive/10 text-destructive',
};

export function MetricStrip({ items, className }) {
    return (
        <div
            className={cn(
                'grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 xl:grid-cols-4',
                className,
            )}
        >
            {items.map(({ icon: Icon, label, value, detail, tone = 'primary' }) => (
                <div key={label} className="flex items-start justify-between gap-3 bg-card p-4">
                    <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
                        <p className="mt-1.5 truncate text-xl font-semibold tracking-tight">{value}</p>
                        {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
                    </div>
                    {Icon && (
                        <div className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', tones[tone])}>
                            <Icon className="size-4" />
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
