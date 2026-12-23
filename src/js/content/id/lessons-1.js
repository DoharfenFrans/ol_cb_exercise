// Indonesian lessons: infra, linux, bash. {{code}} = the code block from the English lesson, in order.
export default {
  'infra.resources': { title: 'Saturasi resource: CPU, memory, disk, I/O', md: `
**Load average bukan pemakaian CPU.** Di Linux, angka ini menghitung task yang sedang jalan *dan* task yang menunggu di uninterruptible sleep (biasanya menunggu disk). Bandingkan dengan jumlah core (\`nproc\`). Load 12 di mesin 4 core, dengan CPU 70% idle dan \`%wa\` tinggi, artinya masalahnya di I/O, bukan di CPU.

| Gejala | Kemungkinan artinya | Bukti berikutnya |
|---|---|---|
| \`%us\`/\`%sy\` tinggi, load kurang lebih sama atau lebih besar dari jumlah core | CPU saturation | \`top\`/\`ps --sort=-%cpu\`, CPU per proses |
| CPU rendah, \`%wa\` tinggi, load tinggi | Menunggu disk atau network filesystem | \`iostat -x 1\`, \`iotop\`, \`dmesg\` |
| Kolom *available* di \`free\` kecil, swap terpakai dan terus naik | Memory pressure | \`ps --sort=-rss\`, \`vmstat 1\` (si/so) |
| Proses hilang, ada "Killed" di log | OOM killer | \`dmesg -T \\| grep -i oom\`, \`journalctl -k\` |
| "No space left on device" padahal \`df -h\` masih ada ruang | Inode habis | \`df -i\`, cari direktori yang isinya banyak file kecil |

**Memory:** baca kolom *available* di \`free\`, bukan *free*. Linux memakai memory yang menganggur sebagai page cache, dan cache itu bisa dilepas kapan saja. Tekanan memory terlihat dari swapping (\`si\`/\`so\` di \`vmstat\`), major fault yang naik, dan OOM kill.

**Disk:** kapasitas (\`df -h\`) dan inode (\`df -i\`) adalah dua batas yang berbeda. File yang sudah dihapus tapi masih dibuka sebuah proses tetap memakai ruang sampai prosesnya menutup file itu (\`lsof +L1\`).
`, deep: `Pressure Stall Information (\`/proc/pressure/cpu|memory|io\`) langsung mengukur berapa lama task tertahan. Kalau tersedia, ini sinyal saturasi yang lebih baik daripada load average. Di container ada tambahan batas dari cgroup: container bisa kena OOM kill walaupun host-nya masih punya banyak memory.` },

  'infra.network': { title: 'Jalur jaringan: DNS, TCP, TLS, HTTP', md: `
Telusuri jalurnya berurutan. Setiap layer gagal dengan cara yang berbeda, dan pesan error-nya menunjukkan layer mana yang bermasalah.

| Layer | Gagalnya seperti apa | Artinya |
|---|---|---|
| DNS | \`curl: (6) Could not resolve host\`, \`NXDOMAIN\`, \`SERVFAIL\` | Nama tidak ter-resolve. Belum ada bukti apa pun soal server. |
| TCP refused | \`curl: (7) Failed to connect ... Connection refused\` | Host terjangkau, tapi tidak ada yang listen di port itu (atau ditolak secara aktif). Gagalnya cepat. |
| TCP timeout | \`curl: (28) Connection timed out\` | Paket di-drop: firewall, security group, route, atau host mati. Gagalnya lambat. |
| TLS | \`curl: (35)\`, \`(60) certificate problem\` | TCP sudah berhasil. Sertifikat expired, nama tidak cocok, CA tidak dipercaya, atau versi protokol tidak cocok. |
| Connection reset | \`Connection reset by peer\` | Sisi lawan atau perantara menutup koneksi mendadak (crash, batas di proxy, idle timeout). |
| HTTP | Ada status code | Jalur ke aplikasi sudah terjangkau. Baca keluarga status code-nya. |

**Keluarga HTTP:** 2xx sukses, 3xx redirect, 4xx error di sisi client (termasuk salah autentikasi dan rate limit), 5xx error di sisi server. Untuk proxy: **502** bad gateway (upstream mengirim respons yang tidak valid atau menutup koneksi), **503** unavailable (tidak ada upstream yang sehat, overload, atau maintenance), **504** gateway timeout (upstream terlalu lambat).

\`curl -v\` menampilkan tiap fase. \`curl -w '%{time_namelookup} %{time_connect} %{time_appconnect} %{time_starttransfer} %{time_total}\\n'\` menunjukkan di fase mana waktu terbuang.
` },

  'infra.observability': { title: 'Monitoring, cloud primitives, dan blast radius', md: `
**Metrics** menjawab "seberapa banyak / seberapa sering / sejak kapan" (rate, error, saturasi, latency). **Logs** menjawab "apa yang terjadi pada satu event". **Traces** menjawab "di bagian mana dari jalur request waktu atau error-nya muncul".

Alert adalah **gejala** ("p99 latency tinggi"). Bukti penyebab baru kamu cari *setelah* alert itu muncul: deploy, dependency yang jenuh, disk penuh. Jangan pernah melaporkan alert sebagai penyebab.

**Cloud primitives yang perlu dikenali:** VM (compute), block storage (disk yang dipasang ke satu VM), object storage (lewat HTTP API, tanpa semantik POSIX), managed database (OS-nya bukan milikmu), VPC / subnet / route table / firewall atau security group (siapa boleh menjangkau siapa).

**Dependency mapping dan blast radius:** sebelum mengubah apa pun, daftar dulu apa yang bergantung pada komponen itu (caller di atasnya) dan apa yang menjadi dependency-nya. Me-restart database, DNS, atau node yang dipakai bersama akan berdampak ke semua yang ada di belakangnya. Pilih aksi terkecil yang bisa dibatalkan.
` },

  'linux.text': { title: 'Mencari sesuatu di log', md: `
Contoh log yang dipakai di bawah (\`app.log\`):

{{code}}

| Tujuan | Command |
|---|---|
| Hanya baris error | \`grep ' ERROR ' app.log\` |
| Hitung baris | \`grep -c ' ERROR ' app.log\` |
| Hitung per tipe | \`awk '{c[$2]++} END {for (k in c) print k, c[k]}' app.log\` |
| Pesan paling sering | \`grep ERROR app.log \\| cut -d' ' -f4- \\| sort \\| uniq -c \\| sort -rn \\| head\` |
| 50 baris terakhir, follow | \`tail -n 50 app.log\`, \`tail -F app.log\` |
| Rentang waktu (timestamp ISO bisa diurutkan sebagai teks) | \`awk '$1 >= "2026-03-02T10:01" && $1 < "2026-03-02T10:03"' app.log\` |
| Ambil satu field | \`sed -n 's/.*id=\\([0-9]*\\).*/\\1/p' app.log\` |

\`uniq\` hanya menggabungkan baris yang *bersebelahan*, jadi selalu \`sort\` dulu. \`grep -c\` menghitung **baris** yang cocok, bukan jumlah kemunculan. Beri tanda kutip pada pattern supaya tidak di-expand oleh shell.
` },

  'linux.procs': { title: 'Proses, port, permission, find, dan xargs', md: `
- **Proses yang mana?** \`ps aux | grep '[n]ginx'\` (tanda kurung membuat grep tidak mencocokkan dirinya sendiri) atau \`pgrep -a nginx\`.
- **Siapa yang listen di port itu?** \`ss -ltnp 'sport = :8080'\`.
- **Signal:** \`kill PID\` mengirim SIGTERM (berhenti dengan sopan). \`kill -9\` (SIGKILL) tidak bisa ditangani proses, jadi cleanup dilewati. Pakai paling akhir.
- **Permission:** \`ls -l\` menampilkan \`-rwxr-x---\` untuk owner/group/other. Direktori butuh \`x\` supaya bisa dimasuki. \`namei -l /path\` menunjukkan komponen path mana yang menghalangimu.
- **find + xargs:** \`find /var/log -name '*.log' -mtime +7 -print0 | xargs -0 ls -l\` (pemisah null membuat nama file ber-spasi tetap aman). Lakukan preview dengan \`-print\` atau \`ls\` **sebelum** menambahkan \`-delete\` atau \`rm\`.

**Stream dan redirection**

| Sintaks | Artinya |
|---|---|
| \`cmd > out\` | stdout ke file (menimpa) |
| \`cmd >> out\` | menambahkan di akhir file |
| \`cmd 2> err\` | stderr ke file |
| \`cmd > out 2>&1\` | keduanya ke file yang sama (urutan berpengaruh) |
| \`cmd \\| tee out\` | tampilkan sekaligus simpan |

**Exit status:** \`$?\` bernilai 0 kalau sukses dan 1-255 kalau gagal. \`grep\` mengembalikan 1 kalau tidak ada yang cocok. Itu belum tentu error, berbeda dengan 2 (salah pemakaian atau file bermasalah).
` },

  'linux.safe': { title: 'Kebiasaan aman saat memakai command', md: `
1. **Baca dulu, baru tulis.** \`ls\`, \`cat\`, \`grep\`, \`systemctl status\`, \`journalctl\`, \`ss\` tidak mengubah apa pun.
2. **Preview glob yang destruktif.** Ganti \`rm\` dengan \`ls\` atau \`echo\` dulu, lalu baca daftarnya.
3. **Batasi scope.** \`rm -rf "$dir"/\` dengan \`$dir\` kosong bisa jadi bencana. Validasi variabelnya.
4. **Pilih perubahan yang bisa dibatalkan.** Salin config sebelum diedit, pakai \`systemctl reload\` dibanding \`restart\` kalau didukung.
5. **Jangan pipe langsung ke shell** dari network, dan jangan menempel command yang tidak bisa kamu jelaskan.
6. **Catat apa yang kamu jalankan** (terminal log atau catatan), supaya handover berisi fakta.
` },

  'bash.basics': { title: 'Variabel, quoting, dan argumen', md: `
{{code}}

**Beri tanda kutip pada setiap expansion** kecuali kamu *memang* ingin word splitting dan globbing. Kalau \`$file\` tanpa kutip berisi spasi, hasilnya terpecah jadi dua argumen, dan \`*\` akan di-expand menjadi nama-nama file. Single quote mencegah semua expansion.

**Argumen:** \`$1..$9\` argumen posisi, \`$#\` jumlahnya, \`"$@"\` setiap argumen apa adanya, \`$0\` nama script, \`$?\` status terakhir.

**Validasi di awal:** cek jumlah argumen, cek file ada dan bisa dibaca, cek angka dengan \`[[ $x =~ ^[0-9]+$ ]]\`. Tulis pesan error ke stderr (\`>&2\`) dan keluar dengan status bukan nol.
`, deep: '`[[ ... ]]` adalah keyword Bash (tanpa word splitting, mendukung `=~` dan `&&`). `[ ... ]` / `test` adalah bentuk POSIX dan wajib diberi kutip. Di `sh` (dash), `[[`, array, `<(...)`, `&>`, dan `${var//x/y}` bisa jadi tidak tersedia.' },

  'bash.control': { title: 'Conditional, loop, function, dan getopts', md: `
{{code}}

| Test | Artinya |
|---|---|
| \`-f\` / \`-d\` / \`-e\` | file biasa / direktori / ada |
| \`-r\` / \`-w\` / \`-x\` | bisa dibaca / ditulis / dieksekusi |
| \`-z\` / \`-n\` | string kosong / tidak kosong |
| \`-eq -ne -lt -gt\` atau \`(( ))\` | perbandingan angka |
| \`==\` / \`=~\` di dalam \`[[ ]]\` | cocok glob / cocok regex |

Pakai **getopts** untuk flag (\`getopts ":n:c:" opt\`). Function mengembalikan status lewat \`return N\`, dan mengeluarkan output lewat stdout.
` },

  'bash.safety': { title: 'Exit code, set -euo pipefail, trap, dan retry', md: `
\`set -e\` membuat script keluar ketika banyak jenis command gagal. \`set -u\` menganggap variabel yang belum di-set sebagai error. \`set -o pipefail\` membuat pipeline gagal kalau **salah satu** tahapnya gagal.

**Caveat, jadi jangan anggap ini penanganan error yang lengkap:**
- \`set -e\` diabaikan di dalam kondisi \`if\`, daftar \`&&\`/\`||\`, dan kondisi \`while\`. Perilakunya juga bisa mengejutkan di function yang dipanggil dalam konteks tersebut.
- \`grep\` mengembalikan 1 untuk "tidak ada yang cocok". Di bawah \`set -e\`, itu mematikan script kecuali kamu menanganinya (\`|| true\`, atau dites di \`if\`).
- \`cmd | head\` bisa gagal karena SIGPIPE kalau \`pipefail\` aktif.
- Ia tidak memberi tahu *apa* yang gagal. Cek command yang kritis secara eksplisit dan tulis pesan error.

**Cleanup dengan trap**

{{code}}

**Retry terbatas dengan logging**

{{code}}

**Idempotent:** menjalankan script dua kali menghasilkan kondisi akhir yang sama (\`mkdir -p\`, cek dulu sebelum membuat). **Timeout:** \`timeout 10 cmd\`, \`curl --max-time\`. **Jangan pernah \`eval\` input yang tidak tepercaya**: ia mengeksekusi data sebagai kode. Pakai array sebagai gantinya (\`cmd=(ls -l "$dir"); "\${cmd[@]}"\`).
` },

  'bash.text': { title: 'Text processing dan analisis log', md: `
{{code}}

- Masukkan nilai dari shell ke awk dengan \`-v name="$value"\`. Jangan pernah menyisipkannya langsung ke teks program awk.
- **Nama file yang mengandung spasi** aman kalau diberi kutip: \`"$file"\`, dan pakai \`--\` sebelum nama file yang mungkin diawali \`-\`.
- Tangani **file kosong** (hasil hitung harus 0, bukan kosong) dan **baris yang rusak** (lewati dan hitung, jangan crash).
- Hitung ke dalam variabel, lalu bandingkan sebagai angka dengan \`(( ))\`.
` },

  'bash.portability': { title: 'Bash vs POSIX sh, dan risiko injection', md: `
Pakai \`#!/usr/bin/env bash\` kalau kamu memakai fitur Bash. Kalau script harus jalan di \`sh\` (Alpine, \`dash\`), hindari \`[[ ]]\`, array, \`(( ))\`, \`&>\`, process substitution, dan asumsi soal \`local\`. Uji dengan \`dash -n script.sh\` atau \`shellcheck -s sh\`.

**Injection:** kalau input dari user sampai ke \`eval\`, \`bash -c "..."\`, \`sh -c "$input"\`, atau expansion tanpa kutip yang dipakai sebagai command, input itu bisa menjalankan command. Cara yang lebih aman: kirim argumen sebagai kata terpisah (\`cmd "$input"\`), validasi dengan regex allow-list, dan pakai \`--\` untuk menghentikan parsing opsi.
` },
};
