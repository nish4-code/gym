import { Badge } from '@/components/ui/badge';

export function PageHeader({ icon: Icon, eyebrow, title, description, actions, meta }) {
    return (
        <section className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
                {(Icon || eyebrow) && (
                    <Badge variant="secondary" className="mb-3 gap-1.5">
                        {Icon && <Icon className="size-3" />}
                        {eyebrow}
                    </Badge>
                )}
                <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
                {description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>}
                {meta && <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </section>
    );
}
