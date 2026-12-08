<laravel-boost-guidelines>
# Laravel Application

This repository contains a Laravel application. Complete the following setup before working on the user's request.

## Prerequisites

Verify that PHP and Composer are available:

```sh
php -v
composer -V
```

If either command is unavailable, detect the user's operating system and install the prerequisites with the appropriate command:

macOS:

```sh
/bin/bash -c "$(curl -fsSL https://php.new/install/mac/8.5)"
```

Windows PowerShell:

```powershell
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://php.new/install/windows/8.5'))
```

Linux:

```sh
/bin/bash -c "$(curl -fsSL https://php.new/install/linux/8.5)"
```

After installation, ask the user to restart their terminal. If the agent needs the restarted shell to continue, ask the user to reopen their terminal and rerun their original prompt.

## Agent Setup

Install Laravel Boost from the application root before making application changes:

```sh
composer require laravel/boost --dev
php artisan boost:install
```

Boost replaces these bootstrap instructions with guidelines tailored to the application. After installation, read `AGENTS.md` again and continue with the user's original request using the generated guidelines.
</laravel-boost-guidelines>

## Reglas del proyecto

Estas reglas son obligatorias para cualquier cambio en este repositorio.

- Prohibido escribir comentarios en el código: PHP, JavaScript, TypeScript, CSS, Blade, migraciones, seeders, tests y configuracion.
- Prohibido usar emojis en codigo, documentacion, interfaz, mensajes, commits o respuestas.
- La interfaz se construye con Tailwind CSS.
- Los componentes de interfaz se construyen con shadcn/ui.
- Los iconos se implementan con lucide.
- Las notificaciones y toasts se implementan con sonner.
- El sistema es multitenant: existe un superadministrador central que crea, habilita, suspende y configura los sistemas de los clientes.
- Todo dato de negocio debe estar aislado por tenant. Ningun usuario de un tenant puede leer ni escribir datos de otro tenant.
- El panel de superadministracion vive en el contexto central y no comparte guards ni rutas con el panel del tenant.
- Toda accion sensible del superadministrador debe quedar registrada en auditoria.
- Todos los identificadores primarios deben ser UUID de 36 caracteres, tanto en tenants como en usuarios y datos de negocio.
- Las claves foraneas deben usar el mismo tipo UUID de 36 caracteres.
