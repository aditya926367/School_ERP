// Admin > Certificates > Manage (GET /api/admin/certificates)
import CertificateRegister from "../../../components/admin/certificates/CertificateRegister";

export default function ManageCertificates() {
  return <CertificateRegister mode="manage" />;
}
