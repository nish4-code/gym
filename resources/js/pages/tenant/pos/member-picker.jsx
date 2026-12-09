import { useEffect, useRef, useState } from 'react';
import { IdCard, LoaderCircle, SearchX, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useMemberLookup } from '@/hooks/use-member-lookup';
import { cn } from '@/lib/utils';

export function MemberPicker({ endpoint, value, onChange, placeholder = 'DNI o nombre del cliente' }) {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [highlight, setHighlight] = useState(0);
    const containerRef = useRef(null);
    const lookup = useMemberLookup(endpoint, query);
    const results = lookup.isStale ? [] : lookup.results;
    const trimmed = query.trim();
    const loading = lookup.pending || lookup.loading;

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);

        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        setHighlight(0);
    }, [lookup.results]);

    const select = (member) => {
        onChange(member);
        setQuery('');
        setOpen(false);
    };

    if (value) {
        return (
            <div className="flex items-center justify-between gap-2 rounded-lg border bg-primary/5 px-3 py-2">
                <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{value.full_name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{value.document_number}</p>
                </div>
                <button
                    type="button"
                    onClick={() => onChange(null)}
                    aria-label="Quitar cliente"
                    className="shrink-0 rounded p-1 text-muted-foreground hover:text-foreground"
                >
                    <X className="size-4" />
                </button>
            </div>
        );
    }

    return (
        <div ref={containerRef} className="relative">
            <IdCard className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
                value={query}
                autoComplete="off"
                onFocus={() => setOpen(true)}
                onChange={(event) => {
                    setQuery(event.target.value);
                    setOpen(true);
                }}
                onKeyDown={(event) => {
                    if (results.length === 0) {
                        return;
                    }

                    if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        setHighlight((current) => (current + 1) % results.length);
                    }

                    if (event.key === 'ArrowUp') {
                        event.preventDefault();
                        setHighlight((current) => (current - 1 + results.length) % results.length);
                    }

                    if (event.key === 'Enter') {
                        event.preventDefault();
                        select(results[highlight]);
                    }
                }}
                placeholder={placeholder}
                className="pl-9 pr-9"
            />
            {loading && (
                <LoaderCircle className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}

            {open && trimmed.length >= 2 && !loading && (
                <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-64 overflow-y-auto rounded-lg border bg-popover p-1 shadow-lg">
                    {results.length === 0 ? (
                        <div className="flex items-center gap-2 px-3 py-3 text-xs text-muted-foreground">
                            <SearchX className="size-4 shrink-0" />
                            Sin resultados para "{trimmed}".
                        </div>
                    ) : (
                        results.map((member, index) => (
                            <button
                                key={member.id}
                                type="button"
                                onMouseEnter={() => setHighlight(index)}
                                onClick={() => select(member)}
                                className={cn(
                                    'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm',
                                    index === highlight ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
                                )}
                            >
                                <span className="truncate font-medium">{member.full_name}</span>
                                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                                    {member.document_number}
                                </span>
                            </button>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}
