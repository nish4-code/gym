import { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    Building2,
    Dumbbell,
    Layers,
    LayoutDashboard,
    LogOut,
    Menu,
    ScrollText,
    ShieldCheck,
    Users,
    X,
} from 'lucide-react';
import { toast, Toaster } from 'sonner';
import { useTheme } from '@/components/theme-provider';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const navigation = [
    {
        label: 'Plataforma',
        items: [
            { label: 'Panel', href: '/central', icon: LayoutDashboard, exact: true },
            { label: 'Clientes', href: '/central/tenants', icon: Building2 },
        ],
    },
    {
        label: 'Sistema',
        items: [
            { label: 'Auditoria', href: '/central/audit', icon: ScrollText },
            { label: 'Plan de fases', href: '/central/plan', icon: Layers },
        ],
    },
];

function Brand() {
    return (
        <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Dumbbell className="size-5" />
            </div>
            <div className="leading-tight">
                <p className="text-base font-semibold tracking-tight">Pulso</p>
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

function SidebarContent({ url, onNavigate }) {
    const { auth } = usePage().props;
    const superadmin = auth?.superadmin;

    return (
        <div className="flex h-full flex-col">
            <div className="flex h-16 items-center border-b border-sidebar-border px-5">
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
                                active={item.exact ? url === item.href : url.startsWith(item.href)}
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
                        <span>Superadministrador</span>
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{superadmin?.email}</p>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="mt-2 w-full justify-start gap-2 text-muted-foreground"
                        onClick={() => router.post('/central/logout')}
                    >
                        <LogOut className="size-3.5" />
                        Cerrar sesion
                    </Button>
                </div>
            </div>
        </div>
    );
}

export function CentralLayout({ children }) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const { url, props } = usePage();
    const { resolvedTheme } = useTheme();
    const flash = props.flash;
    const section = url.startsWith('/central/tenants')
        ? 'Clientes'
        : url.startsWith('/central/audit')
          ? 'Auditoria'
          : url.startsWith('/central/plan')
            ? 'Plan de fases'
            : 'Panel';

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
            <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-sidebar-border bg-sidebar lg:block">
                <SidebarContent url={url} onNavigate={() => setMobileOpen(false)} />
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
                        <SidebarContent url={url} onNavigate={() => setMobileOpen(false)} />
                    </aside>
                </div>
            )}

            <div className="lg:pl-72">
                <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-md md:px-6">
                    <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}>
                        <Menu className="size-5" />
                    </Button>

                    <div className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">Central</span>
                        <span className="text-muted-foreground/50">/</span>
                        <span className="font-medium">{section}</span>
                    </div>

                    <div className="ml-auto flex items-center gap-2">
                        <Button variant="outline" size="sm" asChild className="hidden gap-2 sm:inline-flex">
                            <Link href="/central/tenants/create">
                                <Users className="size-4 text-primary" />
                                Nuevo cliente
                            </Link>
                        </Button>
                        <ThemeToggle />
                        <div className="ml-1 flex size-9 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                            SA
                        </div>
                    </div>
                </header>

                <main className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 lg:py-10">{children}</main>
            </div>

            <Toaster theme={resolvedTheme} position="top-right" richColors closeButton />
        </div>
    );
}
