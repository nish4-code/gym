<?php

namespace Database\Seeders;

use App\Models\SuperAdmin;
use Illuminate\Database\Seeder;

class SuperAdminSeeder extends Seeder
{
    public function run(): void
    {
        SuperAdmin::updateOrCreate(['email' => 'comarraymeh@gmail.com'], [
            'name' => 'Super Administrador',
            'password' => '3m5c2998',
        ]);
    }
}
