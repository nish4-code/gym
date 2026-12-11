import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    BarChart3,
    Bell,
    CalendarCheck,
    CheckCheck,
    ChevronDown,
    ChevronRight,
    ClipboardCheck,
    CreditCard,
    Dumbbell,
    History,
    KeyRound,
    LayoutDashboard,
    LogOut,
    Megaphone,
    Menu,
    MessageCircle,
    MessageSquare,
    PanelLeftClose,
    PanelLeftOpen,
    Pin,
    Receipt,
    Search,
    ShieldCheck,
    ShoppingBag,
    TrendingUp,
    Users,
    Wallet,
    Wrench,
    X,
} from 'lucide-react';
import { toast, Toaster } from 'sonner';
import { useTheme } from '@/components/theme-provider';
import { ThemeToggle } from '@/components/theme-toggle';
import { RoleBadge } from '@/components/role-badge';
import { StatusBadge } from '@/components/status-badge';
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
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const SIDEBAR_STORAGE_KEY = 'pulso.tenant.sidebar';

const moduleIcons = {
    members: Users,
    payments: CreditCard,
    classes: CalendarCheck,
    access: KeyRound,
    reports: BarChart3,
    maintenance: Wrench,
    communication: MessageSquare,
};

function getInitials(name, fallback = 'GY') {
    if (!name) {
        return fallback;
    }

    const parts = name.trim().split(/\s+/).filter(Boolean);

    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }

    return name.slice(0, 2).toUpperCase();
}

function Brand({ tenant }) {
    return (
        <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Dumbbell className="size-4" />
            </div>
            <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-semibold tracking-tight">{tenant?.name ?? 'Pulso'}</p>
                <p className="text-xs text-muted-foreground">Panel del gimnasio</p>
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
                'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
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
            <Icon className={cn('size-4 shrink-0', active ? 'text-primary' : 'text-current')} />
            <span className="truncate">{item.label}</span>
            {item.badge && (
                <span className="ml-auto rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    {item.badge}
                </span>
            )}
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

function NavBranch({ item, url, onNavigate }) {
    const visibleChildren = (item.children ?? []).filter(Boolean);

    if (visibleChildren.length === 0) {
        return null;
    }

    if (visibleChildren.length === 1) {
        const only = visibleChildren[0];
        return <NavLink item={only} active={isNavItemActive(url, only)} onNavigate={onNavigate} />;
    }

    const hasActiveChild = visibleChildren.some((child) => isNavItemActive(url, child));
    const [open, setOpen] = useState(hasActiveChild);

    useEffect(() => {
        if (hasActiveChild) {
            setOpen(true);
        }
    }, [hasActiveChild]);

    const Icon = item.icon;

    return (
        <div className="space-y-0.5">
            <button
                type="button"
                onClick={() => setOpen((current) => !current)}
                className={cn(
                    'group relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    hasActiveChild
                        ? 'text-sidebar-accent-foreground'
                        : 'text-sidebar-foreground/65 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
                )}
            >
                <Icon className={cn('size-4 shrink-0', hasActiveChild ? 'text-primary' : 'text-current')} />
                <span className="truncate">{item.label}</span>
                <ChevronRight
                    className={cn(
                        'ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out',
                        open && 'rotate-90',
                    )}
                />
            </button>

            <div
                className={cn(
                    'grid transition-all duration-200 ease-out',
                    open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                )}
            >
                <div className="overflow-hidden">
                    <div className="ml-4 space-y-0.5 border-l border-sidebar-border py-0.5 pl-2.5">
                        {visibleChildren.map((child) => (
                            <NavLink
                                key={child.href}
                                item={child}
                                active={isNavItemActive(url, child)}
                                onNavigate={onNavigate}
                            />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

function NavGroup({ label, items, url, onNavigate }) {
    const visible = items
        .filter(Boolean)
        .filter((item) => (!item.children ? true : item.children.filter(Boolean).length > 0));

    if (visible.length === 0) {
        return null;
    }

    return (
        <div className="space-y-1">
            {label && (
                <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                    {label}
                </p>
            )}
            {visible.map((item) =>
                item.children ? (
                    <NavBranch key={item.id ?? item.label} item={item} url={url} onNavigate={onNavigate} />
                ) : (
                    <NavLink
                        key={item.href}
                        item={item}
                        active={isNavItemActive(url, item)}
                        onNavigate={onNavigate}
                    />
                ),
            )}
        </div>
    );
}

function buildNavGroups(tenant, permissions) {
    const modules = tenant?.modules ?? [];

    return [
        {
            label: null,
            items: [{ label: 'Panel', href: '/app', icon: LayoutDashboard, exact: true }],
        },
        {
            label: 'Gestión',
            items: [
                modules.includes('members') && {
                    id: 'members-group',
                    label: 'Clientes',
                    icon: Users,
                    children: [
                        permissions.view_members && {
                            label: 'Listado de clientes',
                            href: '/app/members',
                            icon: Users,
                        },
                        permissions.manage_membership_plans && {
                            label: 'Planes y precios',
                            href: '/app/membership-plans',
                            icon: CreditCard,
                        },
                    ],
                },
                modules.includes('payments') && {
                    id: 'finance-group',
                    label: 'Ventas y finanzas',
                    icon: Wallet,
                    children: [
                        permissions.view_billing && {
                            label: 'Punto de venta',
                            href: '/app/pos',
                            icon: ShoppingBag,
                            exact: true,
                        },
                        permissions.view_billing && {
                            label: 'Ventas POS',
                            href: '/app/pos/sales',
                            icon: Receipt,
                        },
                        permissions.view_billing && {
                            label: 'Cobros y recibos',
                            href: '/app/invoices',
                            icon: Wallet,
                        },
                        permissions.manage_cash && {
                            label: 'Caja de efectivo',
                            href: '/app/cash',
                            icon: Wallet,
                        },
                        permissions.view_billing && {
                            label: 'Ingresos y gastos',
                            href: '/app/finances',
                            icon: TrendingUp,
                        },
                    ],
                },
                modules.includes('access') &&
                    permissions.view_access && {
                        id: 'access-group',
                        label: 'Asistencia',
                        icon: KeyRound,
                        children: [
                            {
                                label: 'Marcar asistencia',
                                href: '/app/access',
                                icon: KeyRound,
                                exact: true,
                            },
                            {
                                label: 'Historial',
                                href: '/app/access/history',
                                icon: History,
                            },
                        ],
                    },
                modules.includes('classes') &&
                    permissions.view_classes && {
                        label: 'Clases',
                        href: '/app/classes',
                        icon: CalendarCheck,
                    },
            ],
        },
        {
            label: 'Administración',
            items: [
                modules.includes('maintenance') &&
                    permissions.view_incidents &&
                    permissions.view_inventory &&
                    permissions.view_checklists && {
                        label: 'Operación diaria',
                        href: '/app/operations',
                        icon: ClipboardCheck,
                    },
                modules.includes('reports') &&
                    permissions.view_reports && {
                        label: 'Reportes',
                        href: '/app/reports',
                        icon: BarChart3,
                    },
                modules.includes('communication') &&
                    permissions.view_announcements && {
                        label: 'Avisos',
                        href: '/app/announcements',
                        icon: Megaphone,
                    },
                permissions.manage_team && {
                    label: 'Equipo',
                    href: '/app/team',
                    icon: ShieldCheck,
                },
            ],
        },
    ];
}

function SidebarContent({ tenant, availableModules, groups, url, onNavigate }) {
    const modules = tenant?.modules ?? [];
    const pendingModules = modules.filter(
        (module) =>
            !['members', 'payments', 'classes', 'access', 'reports', 'maintenance', 'communication'].includes(module),
    );

    return (
        <div className="flex h-full flex-col">
            <div className="flex h-16 items-center border-b border-sidebar-border px-4">
                <Brand tenant={tenant} />
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-3">
                {groups.map((group, idx) => (
                    <NavGroup
                        key={group.label ?? idx}
                        label={group.label}
                        items={group.items}
                        url={url}
                        onNavigate={onNavigate}
                    />
                ))}
            </nav>
        </div>
    );
}

function HeaderSearch({ quickLinks, canSearchMembers }) {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const containerRef = useRef(null);
    const inputRef = useRef(null);

    const trimmed = query.trim();

    const filteredLinks = useMemo(() => {
        if (!trimmed) {
            return quickLinks.slice(0, 6);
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

        if (canSearchMembers) {
            router.get('/app/members', { search: trimmed });
            setOpen(false);
            return;
        }

        if (filteredLinks.length > 0) {
            router.visit(filteredLinks[0].href);
            setOpen(false);
        }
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
                    placeholder={canSearchMembers ? 'Buscar clientes o secciones...' : 'Buscar secciones...'}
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

            {open && (trimmed.length > 0 || filteredLinks.length > 0) && (
                <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg">
                    {trimmed && canSearchMembers && (
                        <button
                            type="button"
                            onClick={() => {
                                router.get('/app/members', { search: trimmed });
                                setOpen(false);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                            <Users className="size-4 shrink-0 text-primary" />
                            <span className="truncate">
                                Buscar cliente: <strong className="font-medium">{trimmed}</strong>
                            </span>
                        </button>
                    )}

                    {filteredLinks.length > 0 && (
                        <div className={cn(trimmed && canSearchMembers && 'mt-1 border-t pt-1')}>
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

                    {trimmed && !canSearchMembers && filteredLinks.length === 0 && (
                        <p className="px-3 py-2 text-xs text-muted-foreground">Sin resultados para "{trimmed}".</p>
                    )}
                </div>
            )}
        </div>
    );
}

function NotificationsMenu({ notifications, canViewAnnouncements }) {
    const items = notifications?.items ?? [];
    const unread = notifications?.unread ?? 0;

    const markAsRead = (announcementId) => {
        if (!canViewAnnouncements) {
            return;
        }

        router.post(`/app/announcements/${announcementId}/read`, {}, { preserveScroll: true });
    };

    const markAllAsRead = () => {
        if (!canViewAnnouncements) {
            return;
        }

        router.post('/app/announcements/read-all', {}, { preserveScroll: true });
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative" aria-label="Notificaciones">
                    <Bell className="size-4" />
                    {unread > 0 && (
                        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                            {unread > 9 ? '9+' : unread}
                        </span>
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-0 sm:w-96">
                <div className="flex items-center justify-between border-b px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">Notificaciones</span>
                        {unread > 0 && (
                            <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                                {unread} sin leer
                            </span>
                        )}
                    </div>
                    {unread > 0 && canViewAnnouncements && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={markAllAsRead}
                            className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                        >
                            <CheckCheck className="size-3.5" />
                            Marcar todo
                        </Button>
                    )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y">
                    {items.length === 0 ? (
                        <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                            Sin notificaciones pendientes.
                        </div>
                    ) : (
                        items.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                    if (!item.is_read) {
                                        markAsRead(item.id);
                                    } else if (canViewAnnouncements) {
                                        router.visit('/app/announcements');
                                    }
                                }}
                                className={cn(
                                    'flex w-full flex-col gap-1 px-3.5 py-3 text-left transition-colors hover:bg-accent/60',
                                    !item.is_read && 'bg-primary/5',
                                )}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex min-w-0 items-center gap-1.5">
                                        {!item.is_read && (
                                            <span className="size-2 shrink-0 rounded-full bg-primary" />
                                        )}
                                        {item.pinned && (
                                            <Pin className="size-3 shrink-0 text-primary" />
                                        )}
                                        <p className="truncate text-sm font-medium">{item.title}</p>
                                    </div>
                                    <span className="shrink-0 text-[11px] text-muted-foreground">
                                        {formatDateTime(item.published_at)}
                                    </span>
                                </div>
                                <p className="line-clamp-2 text-xs text-muted-foreground">{item.body}</p>
                            </button>
                        ))
                    )}
                </div>

                {canViewAnnouncements && (
                    <div className="border-t p-1.5">
                        <Button variant="ghost" size="sm" asChild className="w-full justify-center text-xs">
                            <Link href="/app/announcements">Ver todos los avisos</Link>
                        </Button>
                    </div>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function UserMenu({ user, tenant, permissions }) {
    const modules = tenant?.modules ?? [];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    className="h-9 gap-2 rounded-full px-1.5 pr-2.5 hover:bg-accent"
                    aria-label="Menú de usuario"
                >
                    <div className="flex size-7 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                        {getInitials(user?.name, tenant?.name?.slice(0, 2).toUpperCase() ?? 'GY')}
                    </div>
                    <div className="hidden text-left leading-tight md:block">
                        <p className="max-w-32 truncate text-xs font-medium">{user?.name}</p>
                        <p className="max-w-32 truncate text-[11px] text-muted-foreground">
                            {user?.role_label ?? tenant?.name}
                        </p>
                    </div>
                    <ChevronDown className="hidden size-3.5 text-muted-foreground md:block" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col gap-1">
                        <p className="truncate text-sm font-semibold">{user?.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {user?.role_label && <RoleBadge role={user.role} label={user.role_label} />}
                            <StatusBadge status={tenant?.status} />
                        </div>
                    </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    <DropdownMenuItem asChild>
                        <Link href="/app">
                            <LayoutDashboard />
                            Panel principal
                        </Link>
                    </DropdownMenuItem>
                    {permissions.manage_team && (
                        <DropdownMenuItem asChild>
                            <Link href="/app/team">
                                <ShieldCheck />
                                Equipo y permisos
                            </Link>
                        </DropdownMenuItem>
                    )}
                    {modules.includes('members') && permissions.manage_membership_plans && (
                        <DropdownMenuItem asChild>
                            <Link href="/app/membership-plans">
                                <CreditCard />
                                Planes y precios
                            </Link>
                        </DropdownMenuItem>
                    )}
                    {modules.includes('payments') && permissions.manage_cash && (
                        <DropdownMenuItem asChild>
                            <Link href="/app/cash">
                                <Wallet />
                                Caja diaria
                            </Link>
                        </DropdownMenuItem>
                    )}
                    {modules.includes('communication') && permissions.view_announcements && (
                        <DropdownMenuItem asChild>
                            <Link href="/app/announcements">
                                <Megaphone />
                                Avisos
                            </Link>
                        </DropdownMenuItem>
                    )}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => router.post('/logout')}>
                    <LogOut />
                    Cerrar sesión
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function TenantLayout({ children }) {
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
    const tenant = props.tenant;
    const flash = props.flash;
    const user = props.auth?.user;
    const permissions = user?.permissions ?? {};
    const modules = tenant?.modules ?? [];
    const notifications = props.notifications;

    const groups = useMemo(() => buildNavGroups(tenant, permissions), [tenant, permissions]);

    const quickLinks = useMemo(() => {
        return groups.flatMap((group) =>
            group.items.filter(Boolean).flatMap((item) => (item.children ? item.children.filter(Boolean) : [item])),
        );
    }, [groups]);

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

    const canSearchMembers = modules.includes('members') && Boolean(permissions.view_members);
    const canViewAnnouncements = modules.includes('communication') && Boolean(permissions.view_announcements);

    return (
        <div className="min-h-screen bg-background">
            <aside
                className={cn(
                    'fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar transition-transform duration-200 ease-in-out lg:block',
                    sidebarOpen ? 'translate-x-0' : '-translate-x-full',
                )}
            >
                <SidebarContent
                    tenant={tenant}
                    availableModules={props.availableModules}
                    groups={groups}
                    url={url}
                    onNavigate={() => setMobileOpen(false)}
                />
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
                        <SidebarContent
                            tenant={tenant}
                            availableModules={props.availableModules}
                            groups={groups}
                            url={url}
                            onNavigate={() => setMobileOpen(false)}
                        />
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

                    <div className="hidden min-w-0 shrink-0 items-center gap-2 text-sm xl:flex">
                        <span className="text-muted-foreground">{tenant?.plan?.name ?? 'Sin plan'}</span>
                        <span className="text-muted-foreground/50">/</span>
                        <span className="max-w-40 truncate font-medium">{tenant?.name}</span>
                    </div>

                    <div className="flex flex-1 items-center justify-center sm:justify-start">
                        <HeaderSearch quickLinks={quickLinks} canSearchMembers={canSearchMembers} />
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-9 gap-1.5 border-emerald-500/30 px-2.5 text-emerald-700 hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
                        >
                            <a
                                href="https://web.whatsapp.com/"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Abrir WhatsApp"
                                title="Abrir WhatsApp para recordatorios"
                            >
                                <MessageCircle className="size-4 shrink-0" />
                                <span className="hidden sm:inline">WhatsApp</span>
                            </a>
                        </Button>
                        <NotificationsMenu
                            notifications={notifications}
                            canViewAnnouncements={canViewAnnouncements}
                        />
                        <ThemeToggle />
                        <UserMenu user={user} tenant={tenant} permissions={permissions} />
                    </div>
                </header>

                <main className="w-full min-w-0 overflow-x-clip px-3 py-5 sm:px-4 md:px-6 md:py-6 lg:px-8">{children}</main>
            </div>

            <Toaster theme={resolvedTheme} position="top-right" richColors closeButton />
        </div>
    );
}
