import apiClient from "./apiClient";

export async function loginRequest(credentials) {
  const response = await apiClient.post("login/", credentials);
  return response.data;
}

export async function registerRequest(registrationData) {
  const response = await apiClient.post("register/", registrationData);
  return response.data;
}

export async function getCustomers() {
  return (await apiClient.get("customers/")).data;
}

export async function createCustomer(customerData) {
  return (await apiClient.post("customers/", customerData)).data;
}

export async function getMyCustomerProfile() {
  return (await apiClient.get("customers/me/")).data;
}

export async function getProducts() {
  return (await apiClient.get("products/")).data;
}

export async function createSale(saleData) {
  return (await apiClient.post("sales/", saleData)).data;
}

export async function getBranches() {
  return (await apiClient.get("branches/")).data;
}

export async function createBranch(branchData) {
  return (await apiClient.post("branches/", branchData)).data;
}

export async function updateBranchProductPrice(branchId, productId, prices) {
  return (await apiClient.put(
    `branches/${branchId}/products/${productId}/price/`,
    prices,
  )).data;
}

export async function getManagerReport() {
  return (await apiClient.get("reports/manager/")).data;
}

export async function getDirectorReport() {
  return (await apiClient.get("reports/director/")).data;
}
