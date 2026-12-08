import { Monitor, Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/components/theme-provider';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const options = [
    { value: 'light', label: 'Claro', icon: Sun },
    { value: 'dark', label: 'Oscuro', icon: Moon },
    { value: 'system', label: 'Sistema', icon: Monitor },
];

export function ThemeToggle() {
    const { theme, setTheme } = useTheme();

    const changeTheme = (value, label) => {
        setTheme(value);
        toast.success(`Tema ${label.toLowerCase()} activado`);
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="relative" aria-label="Cambiar tema">
                    <Sun className="size-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                    <Moon className="absolute size-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
                {options.map((option) => {
                    const Icon = option.icon;

                    return (
                        <DropdownMenuItem
                            key={option.value}
                            onClick={() => changeTheme(option.value, option.label)}
                            className="gap-2"
                        >
                            <Icon className="size-4" />
                            <span>{option.label}</span>
                            {theme === option.value && <span className="ml-auto size-1.5 rounded-full bg-primary" />}
                        </DropdownMenuItem>
                    );
                })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
