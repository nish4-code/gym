<?php

namespace App\Mail;

use App\Models\Announcement;
use App\Models\Tenant;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class AnnouncementPublishedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Announcement $announcement,
        public Tenant $tenant,
        public string $recipientType,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->tenant->name.' - '.$this->announcement->title,
        );
    }

    public function content(): Content
    {
        $isMember = $this->recipientType === 'member';

        return new Content(
            markdown: 'mail.announcement-published',
            with: [
                'announcement' => $this->announcement,
                'tenantName' => $this->tenant->name,
                'recipientType' => $this->recipientType,
                'actionUrl' => $isMember ? url('/portal/announcements') : url('/app/announcements'),
                'actionLabel' => $isMember ? 'Ver en el area del socio' : 'Ver en el panel del gimnasio',
            ],
        );
    }
}
