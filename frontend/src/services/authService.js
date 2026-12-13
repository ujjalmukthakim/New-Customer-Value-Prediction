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

export async function updateMyCustomerLocation(location) {
  return (await apiClient.patch("customers/location/", location)).data;
}

export async function getProducts(branchId) {
  return (await apiClient.get("products/", { params: branchId ? { branch: branchId } : {}, skipAuth: true })).data;
}

export async function createProduct(data) { return (await apiClient.post("products/manage/", data)).data; }
export async function getInventory() { return (await apiClient.get("inventory/")).data; }
export async function adjustInventory(data) { return (await apiClient.post("inventory/adjust/", data)).data; }
export async function setupBranchProduct(branchId, data) { return (await apiClient.post(`branches/${branchId}/catalog/`, data)).data; }
export async function placeOrder(data) { return (await apiClient.post("orders/", data)).data; }

export async function createSale(saleData) {
  return (await apiClient.post("sales/", saleData)).data;
}

export async function getBranches() {
  return (await apiClient.get("branches/")).data;
}
export async function getStoreLocations() { return (await apiClient.get("store-locations/", { skipAuth: true })).data; }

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
