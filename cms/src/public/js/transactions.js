// Melakukan checkout untuk semua tiket yang quantity-nya lebih dari 0
async function beliSemua() {
  const buyer = document.getElementById('buyerName').value;
  if (!buyer) return alert("Harap isi NAMA PELANGGAN!");
  
  const selectedTickets = Object.keys(qtyMap).filter(id => qtyMap[id] > 0);
  if (selectedTickets.length === 0) return alert("Pilih minimal 1 tiket!");

  const tickets = await fetch(API_TICKETS, {
    headers: {
      'x-api-key': 'kolamrenang2026'
    }
  }).then(r => r.json());

  // Looping untuk mengirim setiap tiket yang dibeli ke API transaksi
  for (let id of selectedTickets) {
    const t = tickets.find(ticket => ticket.id == id);
    const qty = qtyMap[id];
    for (let i = 0; i < qty; i++) {
      await fetch(API_TRANSACTIONS, {
        method: 'POST',
        headers: {
          'Content-Type':'application/json',
          'x-api-key': 'kolamrenang2026'
        },
        body: JSON.stringify({
          ticketId: t.id,
          name: buyer,
          price: t.price,
          createdAt: new Date().toISOString()
        })
      });
    }
    qtyMap[id] = 0; // Reset quantity setelah beli
  }
  document.getElementById('buyerName').value = "";
  loadData();
  alert("Transaksi Berhasil!");
}

// Menampilkan list transaksi di tab riwayat
function renderTransactions(transactions) {
  const trxEl = document.getElementById('transaksi');
  let total = 0;

  // 1. GROUPING DATA
  const grouped = {};
  transactions.forEach(i => {
    const key = i.name + '-' + (i.ticket?.name || '-');
    if (!grouped[key]) {
      grouped[key] = {
        id: i.id,
        name: i.name,
        ticket: i.ticket?.name || '-',
        qty: 0,
        price: i.price,
        createdAt: i.createdAt
      };
    }
    grouped[key].qty += 1;
    total += i.price;
  });

  // 2. RENDER HASIL GROUP 
  trxEl.innerHTML = Object.values(grouped).map((i, index) => {
    return `
      <tr>
        <!-- GANTI i.id MENJADI index + 1 UNTUK TAMPILAN NOMOR URUT -->
        <td class="py-3 text-center">
          <span class="badge bg-light text-primary fw-bold p-2">${index + 1}</span>
        </td>
        <td class="py-3 text-center fw-bold text-dark">${i.name}</td>
        <td class="py-3 text-center">
          ${i.ticket} <span class="badge bg-secondary-subtle text-secondary small ms-1">${i.qty}x</span>
        </td>
        <td class="py-3 text-center text-success fw-bold">${rupiah(i.price * i.qty)}</td>
        <td class="py-3 text-center text-muted small">${new Date(i.createdAt).toLocaleTimeString()}</td>
        <td class="py-3 text-center">
          <!-- PENTING: Untuk fungsi hapus, TETAP pakai i.id (ID asli database) -->
          <button onclick="hapusTransaksi(${i.id})" class="btn btn-outline-danger btn-sm rounded-3 px-2">
            <i class="bi bi-trash"></i>
          </button>
        </td>
      </tr>
    `;
}).join('');

  document.getElementById('total').innerText = rupiah(total);
}

// Menghapus satu data transaksi
function hapusTransaksi(id) {
  fetch(`${API_TRANSACTIONS}/${id}`, {
    method: 'DELETE',
    headers: {
      'x-api-key': 'kolamrenang2026'
    }
  }).then(loadData);
}

// Menghapus seluruh riwayat transaksi
async function hapusSemuaTransaksi() {
  if (!confirm("Hapus seluruh riwayat transaksi?")) return;
  const trx = await fetch(API_TRANSACTIONS, {
    headers: {
      'x-api-key': 'kolamrenang2026'
    }
  }).then(r => r.json());
  for (let t of trx) { 
    await fetch(`${API_TRANSACTIONS}/${t.id}`, {
      method: 'DELETE',
      headers: {
        'x-api-key': 'kolamrenang2026'
      }
    });
  }
  loadData();
}

// Fungsi untuk download data ke format Excel .xlsx
async function downloadExcel() {
  const transactions = await fetch(API_TRANSACTIONS, {
    headers: {
      'x-api-key': 'kolamrenang2026'
    }
  }).then(r => r.json());

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();
  const todayDate = now.getDate();

  const tanggalCetak = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  // Hitung ringkasan hari ini & grouping semua transaksi
  const grouped = {};
  let todayQty = 0;
  let todayTotal = 0;

  transactions.forEach(i => {
    const d = new Date(i.createdAt);
    const isToday =
      d.getFullYear() === todayYear &&
      d.getMonth() === todayMonth &&
      d.getDate() === todayDate;

    if (isToday) {
      todayQty += 1;
      todayTotal += Number(i.price) || 0;
    }

    const key = i.name + '-' + (i.ticket?.name || '-');
    if (!grouped[key]) {
      grouped[key] = {
        name: i.name,
        ticket: i.ticket?.name || '-',
        qty: 0,
        price: Number(i.price) || 0,
        createdAt: i.createdAt
      };
    }

    grouped[key].qty += 1;
  });

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Laporan Transaksi');

  // Judul & Tanggal/Tahun
  sheet.mergeCells('A1:F1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'LAPORAN TRANSAKSI POOLTICK';
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0D6EFD' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(1).height = 26;

  sheet.mergeCells('A2:F2');
  const dateCell = sheet.getCell('A2');
  dateCell.value = `Tanggal Cetak: ${tanggalCetak}`;
  dateCell.font = { name: 'Calibri', size: 11, italic: true, color: { argb: 'FF555555' } };
  dateCell.alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(2).height = 20;

  // Ringkasan Hari Ini
  sheet.mergeCells('A4:C4');
  sheet.getCell('A4').value = `Jumlah Transaksi Hari Ini: ${todayQty} tiket`;
  sheet.getCell('A4').font = { name: 'Calibri', size: 11, bold: true };

  sheet.mergeCells('D4:F4');
  sheet.getCell('D4').value = `Pendapatan Hari Ini: Rp ${todayTotal.toLocaleString('id-ID')}`;
  sheet.getCell('D4').font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF198754' } };
  sheet.getCell('D4').alignment = { horizontal: 'right' };
  sheet.getRow(4).height = 20;

  // Header Tabel (Baris 6)
  const headerRowIndex = 6;
  const headers = ['No', 'Nama', 'Tiket', 'Qty', 'Nominal', 'Waktu'];
  const headerRow = sheet.getRow(headerRowIndex);
  headerRow.values = headers;
  headerRow.height = 24;

  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFCCCCCC' } },
    left: { style: 'thin', color: { argb: 'FFCCCCCC' } },
    bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } },
    right: { style: 'thin', color: { argb: 'FFCCCCCC' } }
  };

  headerRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D6EFD' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = thinBorder;
  });

  // Isi Data
  let no = 1;
  let grandTotal = 0;
  let totalQty = 0;
  let rowIndex = headerRowIndex + 1;

  Object.values(grouped).forEach(i => {
    const d = new Date(i.createdAt);
    const waktu = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ` +
                  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;

    const total = i.price * i.qty;
    grandTotal += total;
    totalQty += i.qty;

    const row = sheet.getRow(rowIndex);
    row.values = [no, i.name, i.ticket, i.qty, total, waktu];
    row.height = 20;

    row.eachCell((cell, colNumber) => {
      cell.font = { name: 'Calibri', size: 11 };
      cell.border = thinBorder;
      if (rowIndex % 2 === 0) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8F9FA' } };
      }
      if (colNumber === 1 || colNumber === 4) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (colNumber === 5) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '"Rp "#,##0';
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
    });

    no++;
    rowIndex++;
  });

  // Baris Total Keseluruhan
  const totalRow = sheet.getRow(rowIndex);
  sheet.mergeCells(`A${rowIndex}:C${rowIndex}`);
  totalRow.getCell(1).value = 'TOTAL KESELURUHAN';
  totalRow.getCell(4).value = totalQty;
  totalRow.getCell(5).value = grandTotal;
  totalRow.getCell(6).value = '';
  totalRow.height = 24;

  for (let c = 1; c <= 6; c++) {
    const cell = totalRow.getCell(c);
    cell.font = { name: 'Calibri', size: 11, bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE9ECEF' } };
    cell.border = thinBorder;
    if (c === 1) {
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    } else if (c === 4) {
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    } else if (c === 5) {
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
      cell.numFmt = '"Rp "#,##0';
    }
  }

  // Lebar kolom otomatis agar rapi
  sheet.columns = [
    { width: 6 },
    { width: 24 },
    { width: 22 },
    { width: 10 },
    { width: 18 },
    { width: 22 }
  ];

  // Download sebagai .xlsx
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);

  const yyyy = todayYear;
  const mm = String(todayMonth + 1).padStart(2, '0');
  const dd = String(todayDate).padStart(2, '0');

  const a = document.createElement('a');
  a.href = url;
  a.download = `laporan-transaksi-${yyyy}-${mm}-${dd}.xlsx`;
  a.click();

  URL.revokeObjectURL(url);
}