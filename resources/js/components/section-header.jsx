import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SectionHeader({ title, description, href, linkLabel, actions, className }) {
    return (
        <div className={cn('flex flex-wrap items-end justify-between gap-3', className)}>
            <div>
                <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
                {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
            </div>
            {(actions || href) && (
                <div className="flex items-center gap-2">
                    {actions}
                    {href && (
                        <Link
                            href={href}
                            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                        >
                            {linkLabel}
                            <ArrowRight className="size-3.5" />
                        </Link>
                    )}
                </div>
            )}
        </div>
    );
}
