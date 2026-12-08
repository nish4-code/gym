<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\DocumentType;
use App\Enums\MembershipStatus;
use App\Enums\MemberStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreMemberRequest;
use App\Http\Requests\Tenant\UpdateMemberRequest;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Membership;
use App\Models\MembershipPlan;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\InvoiceIssuer;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MemberController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Member::class);

        $search = $request->string('search')->toString();
        $status = $request->string('status')->toString();

        $members = Member::query()
            ->with(['activeMemberships.plan'])
            ->when($search, function ($query) use ($search) {
                $query->where(function ($query) use ($search) {
                    $query->where('first_name', 'like', "%{$search}%")
                        ->orWhere('last_name', 'like', "%{$search}%")
                        ->orWhere('document_number', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when($status, fn ($query) => $query->where('status', $status))
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->paginate(15)
            ->withQueryString();

        $usage = $this->usage();

        return Inertia::render('tenant/members/index', [
            'members' => $members->through(fn (Member $member) => $this->summary($member, $request->user())),
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
            'statuses' => $this->statusOptions(),
            'documentTypes' => $this->documentTypeOptions(),
            'plans' => $this->planOptions(),
            'today' => now()->toDateString(),
            'usage' => $usage,
            'can_create' => $request->user()->can('create', Member::class) && $usage['can_add'],
            'can_manage_plans' => $request->user()->can('viewAny', MembershipPlan::class),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $this->authorize('viewAny', Member::class);

        $search = $request->string('search')->toString();
        $status = $request->string('status')->toString();

        $members = Member::query()
            ->when($search, function ($query) use ($search) {
                $query->where(function ($query) use ($search) {
                    $query->where('first_name', 'like', "%{$search}%")
                        ->orWhere('last_name', 'like', "%{$search}%")
                        ->orWhere('document_number', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when($status, fn ($query) => $query->where('status', $status))
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->get();

        AuditLogger::log('members.exported', null, [
            'count' => $members->count(),
            'search' => $search,
            'status' => $status,
        ], TenantContext::get());

        return response()->streamDownload(function () use ($members) {
            $handle = fopen('php://output', 'w');

            fputcsv($handle, [
                'Nombre',
                'Apellidos',
                'Tipo documento',
                'Documento',
                'Correo',
                'Telefono',
                'Estado',
                'Alta',
            ]);

            foreach ($members as $member) {
                fputcsv($handle, [
                    $member->first_name,
                    $member->last_name,
                    $member->document_type->label(),
                    $member->document_number,
                    $member->email,
                    $member->phone,
                    $member->status->label(),
                    $member->joined_at?->toDateString(),
                ]);
            }

            fclose($handle);
        }, 'socios-'.now()->format('Y-m-d').'.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', Member::class);

        return Inertia::render('tenant/members/create', [
            'plans' => $this->planOptions(),
            'statuses' => $this->statusOptions(),
            'documentTypes' => $this->documentTypeOptions(),
            'usage' => $this->usage(),
            'today' => now()->toDateString(),
        ]);
    }

    public function store(StoreMemberRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $member = Member::create([
            'first_name' => $data['first_name'],
            'last_name' => $data['last_name'],
            'document_type' => $data['document_type'],
            'document_number' => $data['document_number'],
            'email' => $data['email'] ?? null,
            'phone' => $data['phone'] ?? null,
            'birthdate' => $data['birthdate'] ?? null,
            'gender' => $data['gender'] ?? null,
            'address' => $data['address'] ?? null,
            'emergency_contact_name' => $data['emergency_contact_name'] ?? null,
            'emergency_contact_phone' => $data['emergency_contact_phone'] ?? null,
            'notes' => $data['notes'] ?? null,
            'status' => $data['status'],
            'joined_at' => $data['joined_at'],
        ]);

        AuditLogger::log('member.created', $member, [
            'status' => $member->status->value,
            'document_number' => $member->document_number,
        ], TenantContext::get());

        if (! empty($data['membership_plan_id'])) {
            $plan = MembershipPlan::findOrFail($data['membership_plan_id']);
            $this->createMembership($member, $plan, Carbon::parse($data['starts_on']), null);
        }

        return redirect("/app/members/{$member->id}")
            ->with('success', 'Socio registrado correctamente.');
    }

    public function show(Request $request, Member $member): Response
    {
        $this->authorize('view', $member);

        $member->load(['memberships' => fn ($query) => $query->with('plan')->orderByDesc('starts_on')]);
        $current = $member->currentMembership();
        $actor = $request->user();

        return Inertia::render('tenant/members/show', [
            'member' => [
                ...$this->summary($member, $actor),
                'birthdate' => $member->birthdate?->toDateString(),
                'gender' => $member->gender,
                'address' => $member->address,
                'emergency_contact_name' => $member->emergency_contact_name,
                'emergency_contact_phone' => $member->emergency_contact_phone,
                'notes' => $member->notes,
                'created_at' => $member->created_at,
            ],
            'current_membership' => $current ? $this->membershipData($current) : null,
            'history' => $member->memberships->map(fn (Membership $membership) => $this->membershipData($membership)),
            'plans' => $this->planOptions(),
            'can_update' => $actor->can('update', $member),
            'can_delete' => $actor->can('delete', $member),
            'can_manage_memberships' => $actor->can('update', $member),
            'can_manage_plans' => $actor->can('viewAny', MembershipPlan::class),
            'can_view_billing' => $actor->can('viewAny', Invoice::class)
                && (TenantContext::get()?->hasModule('payments') ?? false),
            'default_starts_on' => $current
                ? $current->ends_on->copy()->addDay()->toDateString()
                : now()->toDateString(),
        ]);
    }

    public function edit(Request $request, Member $member): Response
    {
        $this->authorize('update', $member);

        return Inertia::render('tenant/members/edit', [
            'member' => [
                'id' => $member->id,
                'first_name' => $member->first_name,
                'last_name' => $member->last_name,
                'full_name' => $member->fullName(),
                'document_type' => $member->document_type->value,
                'document_number' => $member->document_number,
                'email' => $member->email,
                'phone' => $member->phone,
                'birthdate' => $member->birthdate?->toDateString(),
                'gender' => $member->gender,
                'address' => $member->address,
                'emergency_contact_name' => $member->emergency_contact_name,
                'emergency_contact_phone' => $member->emergency_contact_phone,
                'notes' => $member->notes,
                'status' => $member->status->value,
                'joined_at' => $member->joined_at?->toDateString(),
            ],
            'statuses' => $this->statusOptions(),
            'documentTypes' => $this->documentTypeOptions(),
        ]);
    }

    public function update(UpdateMemberRequest $request, Member $member): RedirectResponse
    {
        $data = $request->validated();
        $previousStatus = $member->status;

        $member->update($data);

        AuditLogger::log('member.updated', $member, [
            'status_from' => $previousStatus->value,
            'status_to' => $member->status->value,
        ], TenantContext::get());

        return redirect("/app/members/{$member->id}")
            ->with('success', 'Socio actualizado.');
    }

    public function destroy(Member $member): RedirectResponse
    {
        $this->authorize('delete', $member);

        $metadata = [
            'full_name' => $member->fullName(),
            'document_number' => $member->document_number,
        ];

        $member->delete();

        AuditLogger::log('member.removed', $member, $metadata, TenantContext::get());

        return redirect('/app/members')->with('success', 'Socio dado de baja.');
    }

    private function createMembership(Member $member, MembershipPlan $plan, Carbon $startsOn, ?string $notes): Membership
    {
        $startsOn = $startsOn->copy()->startOfDay();

        $membership = Membership::create([
            'member_id' => $member->id,
            'membership_plan_id' => $plan->id,
            'starts_on' => $startsOn->toDateString(),
            'ends_on' => $startsOn->copy()->addDays($plan->duration_days - 1)->toDateString(),
            'status' => MembershipStatus::Active->value,
            'price_cents' => $plan->price_cents,
            'notes' => $notes,
        ]);

        AuditLogger::log('membership.created', $membership, [
            'member_id' => $member->id,
            'plan' => $plan->name,
            'starts_on' => $membership->starts_on->toDateString(),
            'ends_on' => $membership->ends_on->toDateString(),
        ], TenantContext::get());

        InvoiceIssuer::forMembership($membership);

        if (! $member->isActive()) {
            $member->update(['status' => MemberStatus::Active->value]);
        }

        return $membership;
    }

    private function summary(Member $member, User $actor): array
    {
        $current = $member->relationLoaded('activeMemberships')
            ? $member->activeMemberships->first()
            : $member->currentMembership();

        return [
            'id' => $member->id,
            'first_name' => $member->first_name,
            'last_name' => $member->last_name,
            'full_name' => $member->fullName(),
            'document_type' => $member->document_type->value,
            'document_type_label' => $member->document_type->label(),
            'document_number' => $member->document_number,
            'email' => $member->email,
            'phone' => $member->phone,
            'status' => $member->status->value,
            'status_label' => $member->status->label(),
            'joined_at' => $member->joined_at?->toDateString(),
            'current_membership' => $current ? $this->membershipData($current) : null,
            'can_update' => $actor->can('update', $member),
            'can_delete' => $actor->can('delete', $member),
        ];
    }

    private function membershipData(Membership $membership): array
    {
        $status = $membership->effectiveStatus();

        return [
            'id' => $membership->id,
            'plan_name' => $membership->plan?->name,
            'starts_on' => $membership->starts_on->toDateString(),
            'ends_on' => $membership->ends_on->toDateString(),
            'status' => $status->value,
            'status_label' => $status->label(),
            'price_cents' => $membership->price_cents,
            'days_left' => $membership->daysLeft(),
            'notes' => $membership->notes,
        ];
    }

    private function planOptions(): array
    {
        return MembershipPlan::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get()
            ->map(fn (MembershipPlan $plan) => [
                'id' => $plan->id,
                'name' => $plan->name,
                'price_cents' => $plan->price_cents,
                'duration_days' => $plan->duration_days,
            ])
            ->all();
    }

    private function statusOptions(): array
    {
        return array_map(
            fn (MemberStatus $status) => ['value' => $status->value, 'label' => $status->label()],
            MemberStatus::cases(),
        );
    }

    private function documentTypeOptions(): array
    {
        return array_map(
            fn (DocumentType $type) => ['value' => $type->value, 'label' => $type->label()],
            DocumentType::cases(),
        );
    }

    private function usage(): array
    {
        $tenant = TenantContext::get();
        $total = Member::count();
        $active = Member::where('status', MemberStatus::Active->value)->count();
        $limit = $tenant?->plan?->max_members;

        return [
            'total' => $total,
            'active' => $active,
            'limit' => $limit,
            'can_add' => $limit === null || $total < $limit,
        ];
    }
}
