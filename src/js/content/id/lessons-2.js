// Indonesian lessons: sql, k8s, incident, comms, spoken.
export default {
  'sql.schema': { title: 'Schema, SELECT, join, dan agregasi', md: `
Schema fiktif yang dipakai di seluruh materi:

{{code}}

**Primary key** mengidentifikasi satu baris secara unik. **Foreign key** (\`Orders.CustomerID\`) menunjuk ke key di tabel lain. **NULL** artinya tidak diketahui: \`NULL = NULL\` tidak bernilai true, jadi pakai \`IS NULL\`.

{{code}}

**Cardinality join:** kalau Orders (satu baris per order) di-join ke OrderItems (banyak baris per order), setiap order terulang sebanyak jumlah item-nya. Menjumlahkan \`Orders.TotalAmount\` setelah join seperti itu akan **menggelembungkan** totalnya. Agregasi sisi "banyak" lebih dulu (di CTE atau subquery), baru join. Atau pakai \`COUNT(DISTINCT ...)\` kalau yang dihitung adalah jumlah.

**COUNT(*)** menghitung baris. **COUNT(col)** melewati NULL. \`AVG\` dan \`SUM\` mengabaikan NULL.

**Filter pada tabel kanan di LEFT JOIN** kalau ditaruh di \`WHERE\` akan mengubahnya menjadi inner join (baris NULL ikut terbuang). Taruh di klausa \`ON\` supaya baris yang tidak cocok tetap muncul.

{{code}}
` },

  'sql.data': { title: 'Mengubah data dengan aman: transaksi dan TRY...CATCH', md: `
Sebelum \`UPDATE\` atau \`DELETE\`, jalankan \`WHERE\` yang sama sebagai \`SELECT\` dan cek jumlah barisnya.

{{code}}

- **Atomicity:** semua statement dalam transaksi berhasil, atau tidak ada yang tersimpan.
- Jaga transaksi tetap **pendek**. Transaksi yang terbuka lama menahan lock dan memblokir yang lain.
- **\`GO\` bukan T-SQL.** Ia adalah pemisah batch yang dikenali tool seperti SSMS dan sqlcmd. Kamu tidak bisa memakainya di dalam stored procedure.
- Generic vs T-SQL: \`LIMIT 10\` (generic/MySQL/PostgreSQL) vs \`TOP (10)\`; \`NOW()\` vs \`GETDATE()\`/\`SYSDATETIME()\`; \`IFNULL\` vs \`ISNULL\` atau \`COALESCE\` ANSI; \`BEGIN TRANSACTION\` / \`COMMIT\` / \`ROLLBACK\` sama konsepnya dengan ejaan T-SQL.
` },

  'sql.perf': { title: 'Index, query lambat, blocking, dan deadlock', md: `
**Index** mempercepat pembacaan dengan seek, bukan scan, tapi menambah biaya saat menulis dan memakan ruang. Index yang hilang hanya salah satu kemungkinan penyebab lambat. Yang lain: predicate non-sargable (\`WHERE YEAR(OrderDate)=2026\`), statistik yang usang, parameter sniffing, row multiplication, blocking, server yang terlalu kecil, atau terlalu banyak baris yang dikembalikan.

**Sargable:** \`WHERE OrderDate >= '2026-01-01' AND OrderDate < '2027-01-01'\` bisa memakai index. Function yang membungkus kolom biasanya tidak bisa.

**Selidiki dengan bukti:** actual execution plan (scan, key lookup, estimated vs actual rows), \`SET STATISTICS IO, TIME ON\`, **Query Store** (riwayat plan dan durasi query, untuk melihat regresi setelah perubahan), wait statistics, serta DMV \`sys.dm_exec_requests\` / \`sys.dm_tran_locks\`.

**Blocking vs deadlock**

| | Blocking | Deadlock |
|---|---|---|
| Bentuknya | Sesi B menunggu lock yang dipegang A | A menunggu B **dan** B menunggu A (siklus) |
| Selesai sendiri? | Ya, ketika A commit/rollback | Tidak. SQL Server memilih **victim** (error 1205) lalu me-rollback-nya |
| Bukti | \`blocking_session_id\` di \`sys.dm_exec_requests\`, transaksi yang terbuka lama | Deadlock graph (Extended Events \`xml_deadlock_report\`), error 1205 |
| Arah perbaikan | Transaksi lebih pendek, index, cari head blocker | Urutan akses yang konsisten, transaksi lebih pendek, retry pada victim |

Mematikan sesi (\`KILL spid\`) akan me-rollback pekerjaannya. Itu **jalan terakhir** dan butuh persetujuan.

**Kegagalan koneksi:** telusuri dari luar ke dalam. Nama host ter-resolve? Port terjangkau (default TCP 1433)? Service SQL Server jalan dan listen? Firewall/security group? Kredensial serta izin login/DB? Pengaturan TLS/sertifikat? Connection timeout vs query timeout (timeout *login* dan timeout *command* adalah masalah yang berbeda).
` },

  'sql.ops': { title: 'Mengoperasikan SQL Server: koneksi, pool, log, resource', md: `
Tidak semua masalah database disebabkan query yang buruk. Telusuri dari client menuju engine, dan simpan bukti di setiap langkah.

| Gejala | Area yang mungkin | Bukti read-only pertama |
|---|---|---|
| "Timeout expired" saat *connect* | DNS, port 1433, firewall, service mati, TLS | \`nslookup\`, \`Test-NetConnection\`/\`nc -vz host 1433\`, SQL error log |
| Login failed, **error 18456** | Kredensial, login nonaktif, default DB tidak ada, mode autentikasi | Error log (nomor *state* menunjukkan alasannya), properti login |
| Tidak bisa connect ke **named instance** | SQL Browser (UDP 1434) terblokir atau mati, dynamic port | Connect dengan \`host,port\` untuk melewati Browser |
| "Timeout expired" saat **query** | Blocking, plan lambat, resource wait | \`sys.dm_exec_requests\`, plan, Query Store |
| "Max pool size was reached" | **Connection leak** atau terlalu banyak caller bersamaan | Metrik pool di aplikasi, \`sys.dm_exec_sessions\` dikelompokkan per host/program |
| Banyak sesi sleeping dan terus bertambah | Koneksi tidak dikembalikan ke pool | Hitung per \`host_name\`, \`program_name\`, \`login_name\` |
| Write gagal, "transaction log is full" | Transaksi lama masih terbuka, tidak ada log backup (FULL recovery), disk penuh | \`sys.databases.log_reuse_wait_desc\`, \`DBCC SQLPERF(LOGSPACE)\`, \`df -h\` |
| Semua lambat, tempdb membesar | Sort/spill besar, version store, transaksi snapshot yang lama | DMV pemakaian tempdb, konsumen terbesar |
| Terlihat failover atau restart | Failover AG/cluster, patching, OOM | Error log, log Windows/systemd, dashboard AG |
| Tekanan disk atau memory | Volume data/log penuh, tekanan memory di OS | \`df -h\`, \`free -m\`, \`sys.dm_os_sys_memory\`, wait stats |

**Connection pooling.** Pool di sisi client (misalnya ADO.NET, default maksimum 100 per connection string) memakai ulang koneksi yang terbuka. *Pool exhaustion* artinya semua koneksi di pool sedang dipakai dan caller menunggu sampai **connection timeout** (default 15 detik), lalu gagal dengan "timeout ... max pool size was reached". Penyebabnya: koneksi tidak di-dispose (leak), query panjang atau blocking yang menahan koneksi, atau lonjakan traffic. **Menaikkan max pool size biasanya hanya menutupi leak dan menambah beban server.** Lihat dulu apa yang sedang dikerjakan koneksi-koneksi itu.

{{code}}

**Error log dulu.** Error log SQL Server menampilkan kegagalan login (beserta state), restart, peringatan I/O, dan pesan deadlock/stack dump. Baca untuk jendela waktu insiden sebelum hal lain.

**Transaction log penuh (error 9002).** Log tidak bisa di-truncate selama ada yang masih membutuhkannya: transaksi yang terbuka, log backup yang tidak ada di FULL recovery, atau lag replikasi/AG. Cek \`log_reuse_wait_desc\`. Jangan shrink atau hapus file log sebagai langkah pertama, dan jangan ganti recovery model tanpa DBA, karena itu memutus backup chain.

**tempdb.** Database scratch bersama untuk sort, hash join, temp table, dan row versioning. Ia dibuat ulang saat restart. Pertumbuhannya berasal dari: query yang spill ke disk (estimasi buruk, sort besar), banyak atau besarnya temp table, atau **transaksi snapshot/read-committed-snapshot yang berjalan lama** sehingga version store tidak bisa dibersihkan. Bukti: \`sys.dm_db_file_space_usage\` (user objects, internal objects, version store), \`sys.dm_tran_active_snapshot_database_transactions\` untuk transaksi tertua, dan sesi teratas berdasarkan alokasi tempdb. Restart membebaskan tempdb, tapi juga memutus semua koneksi dan menyembunyikan penyebabnya.

**Failover dan Availability Group (AG).** Failover memindahkan peran primary ke replica lain, jadi client melihat koneksi terputus dan error singkat, lalu terhubung kembali lewat **listener**. Pertanyaan yang perlu dijawab: *apakah terjadi failover (dan kapan)*, *terencana atau otomatis*, *kenapa* (node/OS crash, patching, health check timeout, storage, network partition), dan *apakah sekarang sehat* (semua replica SYNCHRONIZED, antrean send/redo tidak besar). Client harus memakai **nama listener** (dan \`MultiSubnetFailover=True\` untuk setup multi-subnet), bukan nama satu node. Bukti: dashboard AG, \`sys.dm_hadr_availability_replica_states\`, SQL error log, dan log cluster. **Jangan** memaksa failover manual saat insiden kecuali owner yang memutuskan, dan jangan pernah memaksa failover dengan potensi kehilangan data tanpa persetujuan eksplisit.

**Kebiasaan aman:** diagnosis hanya membaca DMV atau log. \`KILL\`, restart service, mengubah max memory, atau mengganti recovery model adalah perubahan: minta persetujuan, tahu cara rollback, dan tahu blast radius-nya (semua aplikasi di instance itu).
`, deep: 'Di Linux, nama service-nya `mssql-server` (`systemctl status mssql-server`) dan log ada di `/var/opt/mssql/log/errorlog`. Batas memory bisa diatur dengan `mssql-conf`. Panduan troubleshooting Linux dari Microsoft di bagian referensi membahas pengecekan koneksi dan startup.' },

  'k8s.workflow': { title: 'Alur troubleshooting dan objek workload', md: `
Kamu sudah mengenal objeknya. Di sini hanya bagian yang menentukan diagnosis.

| Objek | Relevansi untuk troubleshooting |
|---|---|
| Deployment → ReplicaSet → Pod | \`rollout status/history/undo\`; setiap perubahan template membuat ReplicaSet baru |
| StatefulSet | identitas stabil, rollout berurutan; satu Pod yang macet menahan Pod berikutnya; PVC tetap ada |
| DaemonSet | satu Pod per node yang memenuhi syarat; taint bisa mengeluarkan node |
| Job / CronJob | \`backoffLimit\`, \`restartPolicy\`, concurrency policy, Pod yang selesai tetap disimpan |
| Control plane | API server, scheduler (menempatkan Pod), controller-manager (rekonsiliasi); kubelet menjalankan Pod di node |

**Urutan bukti (read-only dulu):**

1. \`kubectl get deploy,rs,pods -n NS -o wide\`: desired vs ready, restart, node.
2. \`kubectl describe pod POD -n NS\`: **State**, **Last State** (reason, exit code), **Events** di bagian bawah.
3. \`kubectl logs POD -n NS [-c CONTAINER]\` dan \`--previous\` untuk instance yang crash.
4. \`kubectl get events -n NS --sort-by=.lastTimestamp\`.
5. \`kubectl get svc,endpoints\` (atau \`endpointslices\`) untuk masalah traffic.
6. Perubahan terakhir: \`kubectl rollout history deploy/NAME\`.

**Konteks:** materi ini memakai Kubernetes generik. Kalau kamu mengenal OpenShift, konsepnya sama (Route berperan seperti Ingress, \`oc\` mirip \`kubectl\`, dan Project membungkus namespace). Ini hanya konteks dan tidak wajib.

**Keamanan:** kumpulkan bukti *sebelum* \`delete pod\`, \`rollout restart\`, atau scaling. Restart menghapus log container sebelumnya dan state di memory yang mungkin kamu butuhkan. Pahami blast radius: perubahan Deployment me-restart semua replica, dan drain node memindahkan semua yang ada di dalamnya.
` },

  'k8s.states': { title: 'Status Pod dan arahnya', md: `
| Status / reason | Artinya | Bukti pertama |
|---|---|---|
| **Pending** | Belum terjadwal (atau menunggu volume) | Events di \`describe\`: pesan \`FailedScheduling\` |
| **ImagePullBackOff / ErrImagePull** | Kubelet tidak bisa menarik image | Events: error yang tepat (not found, unauthorized, timeout) |
| **CrashLoopBackOff** | Container start, keluar, lalu kubelet menunda restart | \`logs --previous\`, exit code di Last State |
| **OOMKilled** (exit 137, reason OOMKilled) | Container melewati **limit** memory-nya | Last State, limits, metrik memory |
| **Error / exit 1** | Error di aplikasi | logs |
| **Running tapi belum Ready** | Readiness probe gagal | event probe di \`describe\`, endpoints |
| **CreateContainerConfigError** | Key ConfigMap/Secret tidak ada | Events menyebut objek yang hilang |
| **Evicted** | Tekanan di node (disk, memory) | kondisi node |

**Penyebab Pending di \`FailedScheduling\`:**
- \`Insufficient cpu/memory\`: **requests** melebihi sisa allocatable di semua node.
- \`node(s) had untolerated taint\`: tambahkan toleration atau pakai node lain.
- \`didn't match Pod's node affinity/selector\`: label tidak cocok.
- \`pod has unbound immediate PersistentVolumeClaims\`: masalah storage.
- **ResourceQuota** namespace terlampaui: error muncul di *ReplicaSet* (\`kubectl describe rs\`), dan Pod-nya tidak pernah dibuat.

**Exit code:** 1 error aplikasi, 137 = 128+9 SIGKILL (OOM atau dimatikan paksa), 139 segfault, 143 SIGTERM.

**Sub-penyebab ImagePull:** typo di tag/nama, image tidak ada, registry privat tanpa \`imagePullSecrets\`, rate limit registry, atau jaringan/DNS dari node.
` },

  'k8s.probes': { title: 'Probe, resource, Service, dan config', md: `
**Probe**
- **Startup**: memberi waktu pada aplikasi yang lambat start. Probe lain nonaktif sampai ini berhasil.
- **Readiness**: kalau gagal, Pod dikeluarkan dari endpoints Service (**tanpa restart**).
- **Liveness**: kalau gagal, kubelet **me-restart** container. Liveness probe yang agresif pada aplikasi yang lambat atau overload menciptakan restart loop.

**Resource:** *requests* menentukan penjadwalan. *limits* ditegakkan saat runtime: melewati limit memory membunuh container (OOMKilled); CPU yang melewati limit hanya di-throttle, tidak dimatikan. **LimitRange** menetapkan default dan batas per namespace; **ResourceQuota** membatasi totalnya.

**Service yang tidak menerima traffic**

{{code}}

Endpoints kosong berarti: selector tidak cocok dengan apa pun, Pod yang cocok belum Ready, atau \`targetPort\` salah. Tipe: **ClusterIP** (internal), **NodePort** (port di setiap node), **LoadBalancer** (LB dari cloud). **Ingress** meroute HTTP(S) berdasarkan host/path ke Service lewat sebuah controller. Nama DNS: \`svc.namespace.svc.cluster.local\`.

**Config:** ConfigMap dan Secret disuntikkan sebagai env var (dibaca saat start, butuh restart untuk berubah) atau file yang di-mount (diperbarui secara bertahap, kecuali memakai \`subPath\`). Key yang hilang menyebabkan \`CreateContainerConfigError\`.

**Storage:** PVC yang tertahan di \`Pending\` (tidak ada PV/StorageClass yang cocok, zona salah) membuat Pod tetap Pending atau ContainerCreating. Lihat event di \`describe pvc\`.

**Dasar RBAC:** error \`Forbidden\` menyebut user/service account, verb, dan resource. Cek dengan \`kubectl auth can-i VERB RESOURCE --as=system:serviceaccount:NS:SA\`.
` },

  'k8s.rollout': { title: 'Rollout dan insiden multi-gejala', md: `
{{code}}

Rollout yang macet dengan \`maxUnavailable: 0\` membuat Pod lama tetap melayani saat Pod baru gagal readiness, sehingga dampaknya terbatas. \`rollout undo\` adalah mitigasi yang valid kalau bukti mengaitkan kegagalan dengan revisi baru, tapi sebutkan bahwa ia menyembunyikan kegagalan, bukan memperbaikinya, dan simpan log lebih dulu.

**Berpikir untuk multi-gejala:** beberapa gejala bisa berasal dari satu penyebab, atau dari beberapa penyebab. Daftar tiap gejala, buktinya, dan satu hipotesis yang menjelaskan paling banyak. Contoh: revisi baru → readiness gagal (timeout ke DB) → replica yang Ready berkurang → beban di sisanya naik → memory naik → OOMKilled. OOM di sini adalah *akibat*, bukan penyebab pertama.
` },

  'incident.sequence': { title: 'Urutan yang bisa diulang', md: `
1. **Tetapkan dampak:** siapa yang terdampak, service mana, sejak kapan, berapa banyak, severity-nya.
2. **Pastikan gejala.** Gejala adalah yang teramati ("5xx rate 8%"); penyebab adalah penjelasannya ("pool habis"). Pisahkan keduanya.
3. **Kumpulkan bukti yang terkait waktu:** metrics, logs, events, **perubahan terbaru**, kesehatan dependency. Samakan timestamp dan zona waktunya.
4. **Susun hipotesis yang eksplisit.** Uji yang paling bernilai dan paling rendah risikonya lebih dulu. Tulis hasil apa yang akan menyangkal masing-masing.
5. **Amankan bukti** dan hindari aksi yang mengganggu secara prematur (restart menghapus log dan state di memory).
6. **Mitigasi dengan aman:** aksi terkecil yang bisa dibatalkan, dengan persetujuan, dan rencana rollback.
7. **Verifikasi pemulihan** dari sisi user/service, bukan hanya karena sebuah command berhasil.
8. **Komunikasikan:** status, dampak, aksi, fakta yang diketahui, yang belum diketahui, dan jam update berikutnya.
9. **Dokumentasikan:** timeline, root cause (*hanya jika didukung bukti*), tindak lanjut, dan pencegahan.

| Panduan severity (contoh) | Kriteria umum |
|---|---|
| SEV1 | Outage penuh atau risiko kehilangan data untuk banyak customer |
| SEV2 | Fitur utama menurun untuk banyak user, atau outage penuh untuk sebagian |
| SEV3 | Penurunan kecil, ada workaround |

Severity mengikuti **dampak**, bukan seberapa berisik alert-nya.
` },

  'incident.reasoning': { title: 'Hipotesis, kualitas bukti, dan klaim yang tidak didukung', md: `
**Kualitas bukti:** langsung (baris log yang menyebut kegagalan) > berkorelasi (metrik yang berubah di waktu yang sama) > anekdotal ("katanya"). Korelasi waktu adalah alasan untuk menguji hipotesis, bukan bukti.

**Bahasa yang tetap jujur**

| Hindari | Pilih |
|---|---|
| "Database adalah root cause-nya." | "Latency database naik jam 14:02, cocok dengan error pertama. Saya sedang memastikan apakah itu penyebabnya." |
| "Sudah fixed." | "Error rate kembali ke baseline jam 14:31 dan bertahan selama 15 menit." |
| "Tidak ada dampak." | "Belum ada dampak yang teramati di metrik yang dicek: A, B. Belum dicek: C." |

**Dua kegagalan bersamaan:** daftar masing-masing, lalu cek apakah satu menjelaskan yang lain. Pod restart *dan* latency DB bisa berarti: restart menyebabkan connection storm (restart → DB); DB yang lambat menggagalkan health check (DB → restart); atau keduanya tidak berhubungan. Timeline yang menentukan: mana yang bergerak lebih dulu?

**Memprioritaskan beberapa alert:** urutkan berdasarkan dampak ke user, tren (memburuk vs stabil), blast radius, dan apakah ada mitigasi. Risiko data corruption yang diam-diam lebih penting daripada alert yang berisik tapi tidak berbahaya.
` },

  'incident.mitigation': { title: 'Mitigasi dan verifikasi yang aman', md: `
Sebelum bertindak, tanyakan: *Apa yang saya harapkan berubah? Apa lagi yang ikut berubah? Bagaimana membatalkannya? Siapa yang harus menyetujui?*

Urutan mitigasi yang disarankan: **hentikan pendarahan dengan perubahan paling kecil** (rollback deploy terbaru, matikan feature flag, geser traffic, scale tier stateless kalau dependency-nya sanggup) sebelum yang invasif (restart database bersama, hapus data, ubah schema production).

**Verifikasi** harus memakai pengukuran yang sama dengan gejala awal: error rate, persentil latency, synthetic check, atau user journey yang nyata. Tunggu cukup lama untuk menyingkirkan penurunan sesaat. Tentukan **kriteria rollback atau eskalasi** di awal: "kalau error rate di atas 2% sepuluh menit setelah perubahan, rollback dan panggil on-call database."
` },

  'comms.update': { title: 'Status update lima bagian', md: `
| Bagian | Isi |
|---|---|
| **Impact** | Siapa/apa yang terdampak, seberapa parah, sejak kapan (UTC) |
| **Evidence** | Fakta yang kamu amati (angka, timestamp), dengan hal yang belum diketahui ditandai |
| **Actions taken** | Apa yang sudah dilakukan, oleh siapa, jam berapa |
| **Current status** | Investigating / mitigated / monitoring / resolved |
| **Next step / next update** | Aksi berikutnya dan **jam yang spesifik** untuk update selanjutnya |

**Contoh (audiens non-teknis)**

> **Impact:** Sejak 14:02 UTC sekitar 8% customer melihat error saat membayar. Browsing tidak terpengaruh.
> **Evidence:** Error rate naik tepat setelah release 14:01. Database sehat. Kami belum tahu penyebabnya.
> **Actions taken:** Release dijeda jam 14:10 dan tim membandingkannya dengan versi sebelumnya.
> **Current status:** Investigating. Dampak stabil, tidak bertambah.
> **Next step:** Rollback kalau perbandingan memastikan penyebabnya release. **Update berikutnya jam 14:45 UTC.**

Aturannya: mulai dari impact, pakai angka dan jam UTC, tandai *confirmed / suspected / unknown*, singkat, hindari jargon untuk pembaca bisnis, dan **jangan pernah** menyebut root cause yang belum terkonfirmasi.
` },

  'comms.audience': { title: 'Audiens teknis vs non-teknis, dan handover', md: `
**Non-teknis:** apa yang dirasakan customer, berapa banyak, apa yang sedang dilakukan, kapan kamu update lagi. Tanpa nama pod, tanpa stack trace.

**Teknis:** sertakan nama service, versi, signature error, link dashboard, command atau query yang tepat yang sudah dijalankan, dan hipotesis beserta bukti yang mendukung dan yang menyangkal.

**Catatan handover** (untuk engineer berikutnya) berisi: kondisi sekarang, timeline aksi beserta jamnya, apa yang sudah disingkirkan, hipotesis yang diurutkan, risiko yang masih terbuka, instruksi rollback, link, siapa saja yang sudah dilibatkan, **dan jadwal pengecekan berikutnya**. Harus bisa dibaca tanpa konteks tambahan.

**Kata-kata yang dihindari:** "harusnya aman", "mungkin bukan apa-apa", "fixed" (tanpa verifikasi), menyalahkan, atau spekulasi yang disajikan sebagai fakta.
` },

  'spoken.method': { title: 'Struktur 45 detik', md: `
**Problem → Approach → Steps → Trade-off → Verify**

1. *Problem* (5 detik): "Tugasnya adalah menghitung baris ERROR dengan aman di log yang nama filenya mengandung spasi."
2. *Approach* (10 detik): "Saya memakai grep -c dengan nama file yang diberi kutip, dan memvalidasi input lebih dulu."
3. *Steps* (15 detik): "Saya cek jumlah argumen, lalu apakah file bisa dibaca, lalu menghitung, dan menangani grep yang mengembalikan 1 kalau tidak ada yang cocok."
4. *Trade-off* (10 detik): "grep menghitung baris, bukan kemunculan; untuk akurasi per field saya akan pakai awk."
5. *Verify* (5 detik): "Saya uji file kosong, tanpa kecocokan, dan nama file dengan spasi."

Pada kecepatan bicara normal, 30 sampai 60 detik kira-kira **80 sampai 150 kata**. Pakai kalimat pendek. Sebut kata urutan: first, then, finally. Jangan membacakan kode simbol demi simbol.

Aplikasi ini **tidak** menilai suara dan tidak merekam audio. Ia hanya memeriksa bahwa transkripmu cukup panjang, lalu kamu menilai diri sendiri dengan lima kriteria. Asesmen yang asli menilai cara bicara yang sebenarnya, jadi latihan juga dengan suara dan timer.
` },
};
