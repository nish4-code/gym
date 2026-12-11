<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\CashMovementType;
use App\Enums\CashSessionStatus;
use App\Enums\ExpenseCategory;
use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Models\CashMovement;
use App\Models\CashSession;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\PosSale;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class FinanceController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Invoice::class);

        $view = $request->string('view')->toString() === 'year' ? 'year' : 'month';
        $category = $request->string('category')->toString();

        $year = (int) $request->integer('year', now()->year);
        if ($year < 2020 || $year > now()->year + 2) {
            $year = now()->year;
        }

        $periodParam = $request->string('period')->toString();
        $monthDate = preg_match('/^\d{4}-\d{2}$/', $periodParam)
            ? Carbon::createFromFormat('Y-m', $periodParam)->startOfMonth()
            : now()->startOfMonth();

        if ($view === 'year') {
            $start = Carbon::create($year, 1, 1)->startOfDay();
            $end = Carbon::create($year, 12, 31)->endOfDay();
            $periodLabel = "Año {$year}";
        } else {
            $start = $monthDate->copy()->startOfMonth();
            $end = $monthDate->copy()->endOfMonth();
            $year = $start->year;
            $periodLabel = ucfirst($start->copy()->locale('es')->translatedFormat('F Y'));
        }

        $membershipIncome = (int) Payment::query()
            ->whereBetween('paid_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->sum('amount_cents');

        $posIncome = (int) PosSale::query()
            ->whereBetween('sold_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->sum('total_cents');

        $totalIncome = $membershipIncome + $posIncome;

        $periodExpensesQuery = Expense::query()
            ->whereBetween('expense_date', [$start->toDateString(), $end->toDateString()]);

        $totalExpenses = (int) (clone $periodExpensesQuery)->sum('amount_cents');
        $staffExpenses = (int) (clone $periodExpensesQuery)
            ->where('category', ExpenseCategory::Staff->value)
            ->sum('amount_cents');

        $byCategoryRaw = (clone $periodExpensesQuery)
            ->selectRaw('category, SUM(amount_cents) as total_cents, COUNT(*) as total_count')
            ->groupBy('category')
            ->get()
            ->keyBy(fn ($row) => $row->category instanceof ExpenseCategory ? $row->category->value : (string) $row->category);

        $byCategory = array_map(function (ExpenseCategory $cat) use ($byCategoryRaw) {
            $row = $byCategoryRaw->get($cat->value);

            return [
                'category' => $cat->value,
                'label' => $cat->label(),
                'total_cents' => (int) ($row?->total_cents ?? 0),
                'count' => (int) ($row?->total_count ?? 0),
            ];
        }, ExpenseCategory::cases());

        $staffBreakdown = (clone $periodExpensesQuery)
            ->where('category', ExpenseCategory::Staff->value)
            ->with('staffUser')
            ->get()
            ->groupBy(fn (Expense $expense) => $expense->staff_user_id ?? 'unassigned')
            ->map(function ($group) {
                $first = $group->first();

                return [
                    'staff_id' => $first->staff_user_id,
                    'staff_name' => $first->staffUser?->name ?? 'Sin asignar (general)',
                    'staff_role' => $first->staffUser?->role?->label(),
                    'total_cents' => (int) $group->sum('amount_cents'),
                    'count' => $group->count(),
                ];
            })
            ->sortByDesc('total_cents')
            ->values()
            ->all();

        $expenses = (clone $periodExpensesQuery)
            ->with(['staffUser', 'registeredBy'])
            ->when($category && in_array($category, ExpenseCategory::values(), true), fn ($q) => $q->where('category', $category))
            ->orderByDesc('expense_date')
            ->orderByDesc('created_at')
            ->paginate(15)
            ->withQueryString();

        $annualSeries = $this->annualSeries($year);

        $staffUsers = User::query()
            ->orderBy('name')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'role_label' => $user->role->label(),
            ])
            ->values()
            ->all();

        $availableYears = collect(range(now()->year - 2, now()->year + 1))
            ->reverse()
            ->values()
            ->all();

        return Inertia::render('tenant/finances/index', [
            'filters' => [
                'view' => $view,
                'period' => $monthDate->format('Y-m'),
                'year' => $year,
                'category' => $category,
                'label' => $periodLabel,
            ],
            'periods' => $this->recentPeriods(),
            'years' => $availableYears,
            'summary' => [
                'income_cents' => $totalIncome,
                'memberships_income_cents' => $membershipIncome,
                'pos_income_cents' => $posIncome,
                'expenses_cents' => $totalExpenses,
                'staff_expenses_cents' => $staffExpenses,
                'other_expenses_cents' => max(0, $totalExpenses - $staffExpenses),
                'net_cents' => $totalIncome - $totalExpenses,
            ],
            'by_category' => $byCategory,
            'staff_breakdown' => $staffBreakdown,
            'annual_series' => $annualSeries,
            'expenses' => $expenses->through(fn (Expense $expense) => [
                'id' => $expense->id,
                'category' => $expense->category->value,
                'category_label' => $expense->category->label(),
                'concept' => $expense->concept,
                'amount_cents' => $expense->amount_cents,
                'payment_method' => $expense->payment_method->value,
                'payment_method_label' => $expense->payment_method->label(),
                'expense_date' => $expense->expense_date->toDateString(),
                'staff_name' => $expense->staffUser?->name,
                'registered_by' => $expense->registeredBy?->name,
                'reference' => $expense->reference,
                'notes' => $expense->notes,
            ]),
            'categories' => array_map(
                fn (ExpenseCategory $cat) => ['value' => $cat->value, 'label' => $cat->label()],
                ExpenseCategory::cases(),
            ),
            'methods' => array_map(
                fn (PaymentMethod $method) => ['value' => $method->value, 'label' => $method->label()],
                PaymentMethod::cases(),
            ),
            'staff_users' => $staffUsers,
            'today' => now()->toDateString(),
            'can_manage' => $request->user()->role->canManageBilling(),
        ]);
    }

    public function storeExpense(Request $request): RedirectResponse
    {
        abort_unless($request->user()->role->canManageBilling(), 403);

        $tenantId = TenantContext::id();

        $data = $request->validate([
            'category' => ['required', Rule::in(ExpenseCategory::values())],
            'concept' => ['required', 'string', 'max:150'],
            'amount_cents' => ['required', 'integer', 'min:1', 'max:100000000'],
            'payment_method' => ['required', Rule::in(PaymentMethod::values())],
            'expense_date' => ['required', 'date'],
            'staff_user_id' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($query) => $query->where('tenant_id', $tenantId)),
            ],
            'reference' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $user = $request->user();

        $expense = DB::transaction(function () use ($data, $user) {
            $isCash = $data['payment_method'] === PaymentMethod::Cash->value;
            $session = $isCash
                ? CashSession::where('status', CashSessionStatus::Open->value)->latest('opened_at')->first()
                : null;

            $expense = Expense::create([
                'category' => $data['category'],
                'concept' => $data['concept'],
                'amount_cents' => $data['amount_cents'],
                'payment_method' => $data['payment_method'],
                'expense_date' => $data['expense_date'],
                'staff_user_id' => $data['category'] === ExpenseCategory::Staff->value ? ($data['staff_user_id'] ?? null) : null,
                'cash_session_id' => $session?->id,
                'registered_by' => $user->id,
                'reference' => $data['reference'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            if ($session) {
                CashMovement::create([
                    'cash_session_id' => $session->id,
                    'type' => CashMovementType::Expense->value,
                    'method' => PaymentMethod::Cash->value,
                    'concept' => 'Gasto: '.$expense->concept,
                    'amount_cents' => $expense->amount_cents,
                    'created_by' => $user->id,
                ]);
            }

            return $expense;
        });

        AuditLogger::log('expense.created', $expense, [
            'category' => $expense->category->value,
            'concept' => $expense->concept,
            'amount_cents' => $expense->amount_cents,
            'staff_user_id' => $expense->staff_user_id,
        ], TenantContext::get());

        return back()->with('success', 'Gasto registrado correctamente.');
    }

    public function destroyExpense(Request $request, Expense $expense): RedirectResponse
    {
        abort_unless($request->user()->role->canManageBilling(), 403);

        $metadata = [
            'category' => $expense->category->value,
            'concept' => $expense->concept,
            'amount_cents' => $expense->amount_cents,
        ];

        $expense->delete();

        AuditLogger::log('expense.deleted', $expense, $metadata, TenantContext::get());

        return back()->with('success', 'Gasto eliminado.');
    }

    private function annualSeries(int $year): array
    {
        $monthsEs = [
            1 => 'Ene',
            2 => 'Feb',
            3 => 'Mar',
            4 => 'Abr',
            5 => 'May',
            6 => 'Jun',
            7 => 'Jul',
            8 => 'Ago',
            9 => 'Sep',
            10 => 'Oct',
            11 => 'Nov',
            12 => 'Dic',
        ];

        $series = [];

        for ($month = 1; $month <= 12; $month++) {
            $mStart = Carbon::create($year, $month, 1)->startOfDay();
            $mEnd = $mStart->copy()->endOfMonth();

            $memberships = (int) Payment::query()
                ->whereBetween('paid_at', [$mStart->toDateTimeString(), $mEnd->toDateTimeString()])
                ->sum('amount_cents');

            $pos = (int) PosSale::query()
                ->whereBetween('sold_at', [$mStart->toDateTimeString(), $mEnd->toDateTimeString()])
                ->sum('total_cents');

            $expenses = (int) Expense::query()
                ->whereBetween('expense_date', [$mStart->toDateString(), $mEnd->toDateString()])
                ->sum('amount_cents');

            $staff = (int) Expense::query()
                ->where('category', ExpenseCategory::Staff->value)
                ->whereBetween('expense_date', [$mStart->toDateString(), $mEnd->toDateString()])
                ->sum('amount_cents');

            $income = $memberships + $pos;

            $series[] = [
                'month' => $month,
                'period' => $mStart->format('Y-m'),
                'label' => $monthsEs[$month],
                'memberships_cents' => $memberships,
                'pos_cents' => $pos,
                'income_cents' => $income,
                'expenses_cents' => $expenses,
                'staff_expenses_cents' => $staff,
                'net_cents' => $income - $expenses,
            ];
        }

        return $series;
    }

    private function recentPeriods(): array
    {
        $periods = [];

        for ($offset = 0; $offset < 12; $offset++) {
            $month = now()->startOfMonth()->subMonths($offset);
            $periods[] = [
                'value' => $month->format('Y-m'),
                'label' => ucfirst($month->copy()->locale('es')->translatedFormat('F Y')),
            ];
        }

        return $periods;
    }
}
