import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    Bell,
    Building2,
    ChevronDown,
    CreditCard,
    Dumbbell,
    Layers,
    LayoutDashboard,
    LogOut,
    Menu,
    PanelLeftClose,
    PanelLeftOpen,
    ScrollText,
    Search,
    ShieldCheck,
    Users,
    X,
} from 'lucide-react';
import { toast, Toaster } from 'sonner';
import { useTheme } from '@/components/theme-provider';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const SIDEBAR_STORAGE_KEY = 'pulso.central.sidebar';

const navigation = [
    {
        label: 'Plataforma',
        items: [
            { label: 'Panel', href: '/central', icon: LayoutDashboard, exact: true },
            { label: 'Clientes', href: '/central/tenants', icon: Building2 },
            { label: 'Planes', href: '/central/plans', icon: CreditCard },
        ],
    },
    {
        label: 'Sistema',
        items: [
            { label: 'Auditoría', href: '/central/audit', icon: ScrollText },
        ],
    },
];

function getInitials(name, fallback = 'SA') {
    if (!name) {
        return fallback;
    }

    const parts = name.trim().split(/\s+/).filter(Boolean);

    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }

    return name.slice(0, 2).toUpperCase();
}

function Brand() {
    return (
        <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Dumbbell className="size-4" />
            </div>
            <div className="leading-tight">
                <p className="text-sm font-semibold tracking-tight">Pulso</p>
                <p className="text-xs text-muted-foreground">Central SaaS</p>
            </div>
        </div>
    );
}

function NavLink({ item, active, onNavigate }) {
    const Icon = item.icon;

    return (
        <Link
            href={item.href}
            onClick={onNavigate}
            className={cn(
                'relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/65 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
            )}
        >
            <span
                className={cn(
                    'absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary opacity-0 transition-opacity',
                    active && 'opacity-100',
                )}
            />
            <Icon className={cn('size-4', active ? 'text-primary' : 'text-current')} />
            <span>{item.label}</span>
        </Link>
    );
}

function isNavItemActive(url, item) {
    const pathname = url.split('?')[0];

    if (item.exact) {
        return pathname === item.href;
    }

    return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function SidebarContent({ url, onNavigate }) {
    return (
        <div className="flex h-full flex-col">
            <div className="flex h-16 items-center border-b border-sidebar-border px-4">
                <Brand />
            </div>

            <nav className="flex-1 overflow-y-auto p-3">
                {navigation.map((group) => (
                    <div key={group.label} className="space-y-1">
                        <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                            {group.label}
                        </p>
                        {group.items.map((item) => (
                            <NavLink
                                key={item.href}
                                item={item}
                                active={isNavItemActive(url, item)}
                                onNavigate={onNavigate}
                            />
                        ))}
                    </div>
                ))}
            </nav>

            <div className="border-t border-sidebar-border p-3">
                <div className="rounded-xl border bg-card p-3">
                    <div className="flex items-center gap-2 text-xs font-medium">
                        <ShieldCheck className="size-4 text-primary" />
                        <span>Consola central</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">Gestión multitenant</p>
                </div>
            </div>
        </div>
    );
}

function CentralHeaderSearch() {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const containerRef = useRef(null);
    const inputRef = useRef(null);

    const quickLinks = useMemo(
        () => [
            ...navigation.flatMap((group) => group.items),
            { label: 'Nuevo cliente', href: '/central/tenants/create', icon: Users },
        ],
        [],
    );

    const trimmed = query.trim();

    const filteredLinks = useMemo(() => {
        if (!trimmed) {
            return quickLinks;
        }

        const needle = trimmed.toLowerCase();

        return quickLinks.filter((item) => item.label.toLowerCase().includes(needle));
    }, [quickLinks, trimmed]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setOpen(false);
            }
        };

        const handleKeyDown = (event) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                inputRef.current?.focus();
                setOpen(true);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    const handleSubmit = (event) => {
        event.preventDefault();

        if (!trimmed) {
            return;
        }

        router.get('/central/tenants', { search: trimmed });
        setOpen(false);
    };

    return (
        <div ref={containerRef} className="relative w-full max-w-md">
            <form onSubmit={handleSubmit} className="relative flex items-center">
                <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
                <Input
                    ref={inputRef}
                    type="search"
                    value={query}
                    onFocus={() => setOpen(true)}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setOpen(true);
                    }}
                    placeholder="Buscar clientes o secciones..."
                    aria-label="Buscar"
                    className="h-9 bg-muted/40 pl-9 pr-14 text-sm"
                />
                {query ? (
                    <button
                        type="button"
                        onClick={() => {
                            setQuery('');
                            inputRef.current?.focus();
                        }}
                        aria-label="Limpiar búsqueda"
                        className="absolute right-2.5 rounded p-0.5 text-muted-foreground hover:text-foreground"
                    >
                        <X className="size-3.5" />
                    </button>
                ) : (
                    <kbd className="pointer-events-none absolute right-2.5 hidden rounded border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
                        Ctrl K
                    </kbd>
                )}
            </form>

            {open && (
                <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg">
                    {trimmed && (
                        <button
                            type="button"
                            onClick={() => {
                                router.get('/central/tenants', { search: trimmed });
                                setOpen(false);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                            <Building2 className="size-4 shrink-0 text-primary" />
                            <span className="truncate">
                                Buscar cliente: <strong className="font-medium">{trimmed}</strong>
                            </span>
                        </button>
                    )}

                    {filteredLinks.length > 0 && (
                        <div className={cn(trimmed && 'mt-1 border-t pt-1')}>
                            <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Acceso rápido
                            </p>
                            {filteredLinks.map((item) => {
                                const Icon = item.icon;

                                return (
                                    <button
                                        key={item.href}
                                        type="button"
                                        onClick={() => {
                                            router.visit(item.href);
                                            setOpen(false);
                                            setQuery('');
                                        }}
                                        className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                                    >
                                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                                        <span className="truncate">{item.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function CentralNotificationsMenu() {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Notificaciones">
                    <Bell className="size-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-0">
                <div className="border-b px-3.5 py-2.5">
                    <span className="text-sm font-semibold">Notificaciones</span>
                </div>
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                    Sin alertas pendientes en la plataforma.
                </div>
                <div className="border-t p-1.5">
                    <Button variant="ghost" size="sm" asChild className="w-full justify-center text-xs">
                        <Link href="/central/audit">Ver auditoría del sistema</Link>
                    </Button>
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function CentralUserMenu({ superadmin }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    className="h-9 gap-2 rounded-full px-1.5 pr-2.5 hover:bg-accent"
                    aria-label="Menú de usuario"
                >
                    <div className="flex size-7 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                        {getInitials(superadmin?.name, 'SA')}
                    </div>
                    <div className="hidden text-left leading-tight md:block">
                        <p className="max-w-32 truncate text-xs font-medium">{superadmin?.name ?? 'Superadmin'}</p>
                        <p className="max-w-32 truncate text-[11px] text-muted-foreground">Superadministrador</p>
                    </div>
                    <ChevronDown className="hidden size-3.5 text-muted-foreground md:block" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col gap-0.5">
                        <p className="truncate text-sm font-semibold">{superadmin?.name ?? 'Superadministrador'}</p>
                        <p className="truncate text-xs text-muted-foreground">{superadmin?.email}</p>
                    </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    <DropdownMenuItem asChild>
                        <Link href="/central">
                            <LayoutDashboard />
                            Panel central
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                        <Link href="/central/tenants/create">
                            <Users />
                            Nuevo cliente
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                        <Link href="/central/plans">
                            <CreditCard />
                            Planes
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                        <Link href="/central/audit">
                            <ScrollText />
                            Auditoría
                        </Link>
                    </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => router.post('/central/logout')}>
                    <LogOut />
                    Cerrar sesión
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function CentralLayout({ children }) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(() => {
        if (typeof window === 'undefined') {
            return true;
        }

        const stored = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);

        return stored === null ? true : stored === 'true';
    });

    const { url, props } = usePage();
    const { resolvedTheme } = useTheme();
    const flash = props.flash;
    const superadmin = props.auth?.superadmin;

    const section = url.startsWith('/central/tenants')
        ? 'Clientes'
        : url.startsWith('/central/plans')
          ? 'Planes'
          : url.startsWith('/central/audit')
            ? 'Auditoría'
            : 'Panel';

    useEffect(() => {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarOpen));
    }, [sidebarOpen]);

    useEffect(() => {
        const handleKeyDown = (event) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
                event.preventDefault();
                setSidebarOpen((current) => !current);
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => document.removeEventListener('keydown', handleKeyDown);
    }, []);

    useEffect(() => {
        if (flash?.success) {
            toast.success(flash.success);
        }

        if (flash?.error) {
            toast.error(flash.error);
        }
    }, [flash]);

    return (
        <div className="min-h-screen bg-background">
            <aside
                className={cn(
                    'fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar transition-transform duration-200 ease-in-out lg:block',
                    sidebarOpen ? 'translate-x-0' : '-translate-x-full',
                )}
            >
                <SidebarContent url={url} onNavigate={() => setMobileOpen(false)} />
            </aside>

            {mobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <button
                        type="button"
                        aria-label="Cerrar menú"
                        className="absolute inset-0 bg-black/50"
                        onClick={() => setMobileOpen(false)}
                    />
                    <aside className="absolute inset-y-0 left-0 w-64 border-r border-sidebar-border bg-sidebar shadow-xl">
                        <div className="absolute right-3 top-4 z-10">
                            <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
                                <X className="size-4" />
                            </Button>
                        </div>
                        <SidebarContent url={url} onNavigate={() => setMobileOpen(false)} />
                    </aside>
                </div>
            )}

            <div className={cn('transition-[padding] duration-200 ease-in-out', sidebarOpen ? 'lg:pl-64' : 'lg:pl-0')}>
                <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-md md:px-6">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0 lg:hidden"
                        onClick={() => setMobileOpen(true)}
                        aria-label="Abrir menú"
                    >
                        <Menu className="size-5" />
                    </Button>

                    <Button
                        variant="ghost"
                        size="icon"
                        className="hidden shrink-0 lg:inline-flex"
                        onClick={() => setSidebarOpen((current) => !current)}
                        aria-label={sidebarOpen ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
                        title={sidebarOpen ? 'Ocultar barra lateral (Ctrl+B)' : 'Mostrar barra lateral (Ctrl+B)'}
                    >
                        {sidebarOpen ? <PanelLeftClose className="size-5" /> : <PanelLeftOpen className="size-5" />}
                    </Button>

                    <div className="hidden shrink-0 items-center gap-2 text-sm xl:flex">
                        <span className="text-muted-foreground">Central</span>
                        <span className="text-muted-foreground/50">/</span>
                        <span className="font-medium">{section}</span>
                    </div>

                    <div className="flex flex-1 items-center justify-center sm:justify-start">
                        <CentralHeaderSearch />
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                        <Button variant="outline" size="sm" asChild className="hidden gap-2 md:inline-flex">
                            <Link href="/central/tenants/create">
                                <Users className="size-4 text-primary" />
                                Nuevo cliente
                            </Link>
                        </Button>
                        <CentralNotificationsMenu />
                        <ThemeToggle />
                        <CentralUserMenu superadmin={superadmin} />
                    </div>
                </header>

                <main className="w-full min-w-0 overflow-x-hidden px-3 py-5 sm:px-4 md:px-6 md:py-6 lg:px-8">{children}</main>
            </div>

            <Toaster theme={resolvedTheme} position="top-right" richColors closeButton />
        </div>
    );
}
