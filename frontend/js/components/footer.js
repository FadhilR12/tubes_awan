/** Reusable Footer: the Lost & Found office details. */
export function Footer() {
  const year = new Date().getFullYear();
  return `
    <footer class="footer">
      <div class="container footer-inner">
        <div>
          <h2>Kantor Administrasi Lost &amp; Found</h2>
          <address>
            <span>Lokasi: Pusat Informasi Kampus Lt. 1</span>
            <span>Jam Operasional: Senin - Jumat (08.00 - 16.00 WIB)</span>
            <span>Kontak: <a href="mailto:lostandfound@kampus.ac.id">lostandfound@kampus.ac.id</a></span>
          </address>
        </div>
        <small>&copy; ${year} Campus Lost &amp; Found. Hak cipta dilindungi.</small>
      </div>
    </footer>`;
}

export function mountFooter(target) {
  target.outerHTML = Footer();
}
