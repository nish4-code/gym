import { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    BarChart3,
    CalendarCheck,
    ClipboardCheck,
    CreditCard,
    Dumbbell,
    KeyRound,
    LayoutDashboard,
    LogOut,
    Megaphone,
    Menu,
    MessageSquare,
    ShieldCheck,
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
import { cn } from '@/lib/utils';

const moduleIcons = {
    members: Users,
    payments: CreditCard,
    classes: CalendarCheck,
    access: KeyRound,
    reports: BarChart3,
    maintenance: Wrench,
    communication: MessageSquare,
};

function Brand({ tenant }) {
    return (
        <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Dumbbell className="size-5" />
            </div>
            <div className="min-w-0 leading-tight">
                <p className="truncate text-base font-semibold tracking-tight">{tenant?.name ?? 'Pulso'}</p>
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

function NavGroup({ label, items, url, onNavigate }) {
    const visible = items.filter(Boolean);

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
            {visible.map((item) => (
                <NavLink
                    key={item.href}
                    item={item}
                    active={item.exact ? url === item.href : url.startsWith(item.href)}
                    onNavigate={onNavigate}
                />
            ))}
        </div>
    );
}

function SidebarContent({ tenant, availableModules, url, onNavigate }) {
    const { auth } = usePage().props;
    const user = auth?.user;
    const permissions = user?.permissions ?? {};
    const modules = tenant?.modules ?? [];

    const canManageTeam = permissions.manage_team;
    const groups = [
        {
            label: 'Principal',
            items: [{ label: 'Panel', href: '/app', icon: LayoutDashboard, exact: true }],
        },
        {
            label: 'Personas',
            items: [
                modules.includes('members') &&
                    permissions.view_members && { label: 'Socios', href: '/app/members', icon: Users },
                canManageTeam && { label: 'Equipo', href: '/app/team', icon: ShieldCheck },
            ],
        },
        {
            label: 'Operacion',
            items: [
                modules.includes('payments') &&
                    permissions.view_billing && { label: 'Cobros', href: '/app/invoices', icon: Wallet },
                modules.includes('classes') &&
                    permissions.view_classes && { label: 'Clases', href: '/app/classes', icon: CalendarCheck },
                modules.includes('access') &&
                    permissions.view_access && { label: 'Accesos', href: '/app/access', icon: KeyRound },
                modules.includes('maintenance') &&
                    permissions.view_incidents &&
                    permissions.view_inventory &&
                    permissions.view_checklists && {
                        label: 'Operacion diaria',
                        href: '/app/operations',
                        icon: ClipboardCheck,
                    },
            ],
        },
        {
            label: 'Analisis',
            items: [
                modules.includes('reports') &&
                    permissions.view_reports && { label: 'Informes', href: '/app/reports', icon: BarChart3 },
            ],
        },
        {
            label: 'Comunicacion',
            items: [
                modules.includes('communication') &&
                    permissions.view_announcements && {
                        label: 'Avisos',
                        href: '/app/announcements',
                        icon: Megaphone,
                    },
            ],
        },
    ];

    const pendingModules = modules.filter(
        (module) =>
            !['members', 'payments', 'classes', 'access', 'reports', 'maintenance', 'communication'].includes(module),
    );

    return (
        <div className="flex h-full flex-col">
            <div className="flex h-16 items-center border-b border-sidebar-border px-5">
                <Brand tenant={tenant} />
            </div>

            <nav className="flex-1 overflow-y-auto px-3 pb-4">
                {groups.map((group) => (
                    <NavGroup
                        key={group.label}
                        label={group.label}
                        items={group.items}
                        url={url}
                        onNavigate={onNavigate}
                    />
                ))}

                {pendingModules.length > 0 && (
                    <div className="space-y-1">
                        <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                            Proximamente
                        </p>
                        {pendingModules.map((module) => {
                            const Icon = moduleIcons[module] ?? LayoutDashboard;
                            const label = availableModules?.[module] ?? module;

                            return (
                                <button
                                    key={module}
                                    type="button"
                                    onClick={() => {
                                        onNavigate();
                                        toast.info(`${label} se habilita en una fase posterior`);
                                    }}
                                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground/50 transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
                                >
                                    <Icon className="size-4" />
                                    <span>{label}</span>
                                    <span className="ml-auto rounded-md bg-muted px-1.5 py-0.5 text-[10px]">
                                        Pronto
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </nav>

            <div className="border-t border-sidebar-border p-3">
                <div className="rounded-xl border bg-card p-3">
                    <div className="flex min-w-0 items-center gap-2">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                            {user?.name?.slice(0, 2).toUpperCase() ?? 'GY'}
                        </div>
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{user?.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                        </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={tenant?.status} />
                        {user?.role_label && <RoleBadge role={user.role} label={user.role_label} />}
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="mt-2 w-full justify-start gap-2 text-muted-foreground"
                        onClick={() => router.post('/logout')}
                    >
                        <LogOut className="size-3.5" />
                        Cerrar sesion
                    </Button>
                </div>
            </div>
        </div>
    );
}

export function TenantLayout({ children }) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const { url, props } = usePage();
    const { resolvedTheme } = useTheme();
    const tenant = props.tenant;
    const flash = props.flash;

    useEffect(() => {
        if (flash?.success) {
            toast.success(flash.success);
        }

        if (flash?.error) {
            toast.error(flash.error);
        }
    }, [flash]);

    const sidebar = (onNavigate) => (
        <SidebarContent
            tenant={tenant}
            availableModules={props.availableModules}
            url={url}
            onNavigate={onNavigate}
        />
    );

    return (
        <div className="min-h-screen bg-background">
            <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-sidebar-border bg-sidebar lg:block">
                {sidebar(() => setMobileOpen(false))}
            </aside>

            {mobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <button
                        type="button"
                        aria-label="Cerrar menu"
                        className="absolute inset-0 bg-black/50"
                        onClick={() => setMobileOpen(false)}
                    />
                    <aside className="absolute inset-y-0 left-0 w-72 border-r border-sidebar-border bg-sidebar shadow-xl">
                        <div className="absolute right-3 top-4 z-10">
                            <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
                                <X className="size-4" />
                            </Button>
                        </div>
                        {sidebar(() => setMobileOpen(false))}
                    </aside>
                </div>
            )}

            <div className="lg:pl-72">
                <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-md md:px-6">
                    <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}>
                        <Menu className="size-5" />
                    </Button>

                    <div className="flex min-w-0 items-center gap-2 text-sm">
                        <span className="hidden text-muted-foreground sm:inline">{tenant?.plan?.name ?? 'Sin plan'}</span>
                        <span className="hidden text-muted-foreground/50 sm:inline">/</span>
                        <span className="truncate font-medium">{tenant?.name}</span>
                    </div>

                    <div className="ml-auto flex items-center gap-2">
                        <div className="hidden sm:block">
                            <StatusBadge status={tenant?.status} />
                        </div>
                        <ThemeToggle />
                        <div className="ml-1 flex size-9 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                            {tenant?.name?.slice(0, 2).toUpperCase() ?? 'GY'}
                        </div>
                    </div>
                </header>

                <main className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 lg:py-10">{children}</main>
            </div>

            <Toaster theme={resolvedTheme} position="top-right" richColors closeButton />
        </div>
    );
}
