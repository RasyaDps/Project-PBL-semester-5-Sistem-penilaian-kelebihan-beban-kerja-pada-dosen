<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DataBkd extends Model
{
    protected $table = 'data_bkd';
    protected $primaryKey = 'id_bkd';
    protected $guarded = [];

    protected $casts = [
        'bkd_cocok'    => 'boolean',
        'ditarik_pada' => 'datetime',
    ];

    public function pegawai()
    {
        return $this->belongsTo(Pegawai::class, 'nip', 'nip');
    }
}
