<x-mail::message>
# {{ $announcement->title }}

{!! nl2br(e($announcement->body)) !!}

@if ($announcement->published_at)
<x-mail::panel>
Publicado el {{ $announcement->published_at->format('d/m/Y H:i') }}
</x-mail::panel>
@endif

<x-mail::button :url="$actionUrl">
{{ $actionLabel }}
</x-mail::button>

Este mensaje lo envia {{ $tenantName }} desde su plataforma de gestion.

Gracias,
{{ $tenantName }}
</x-mail::message>
