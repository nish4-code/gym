export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
    return (
        <div className={`rounded-xl border border-dashed p-10 text-center ${className}`}>
            {Icon && (
                <div className="mx-auto flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-5" />
                </div>
            )}
            <p className="mt-3 text-sm font-medium">{title}</p>
            {description && <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
            {action && <div className="mt-4 flex justify-center">{action}</div>}
        </div>
    );
}
