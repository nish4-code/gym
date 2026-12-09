import { cn } from '@/lib/utils';

function Select({ className, children, ...props }) {
    return (
        <select
            data-slot="select"
            className={cn(
                'flex h-10 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-base md:h-9 md:text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30',
                className,
            )}
            {...props}
        >
            {children}
        </select>
    );
}

export { Select };
