export function getErrorMessage(error) {
  if (!error) {
    return 'Something went wrong. Please try again.';
  }

  // Network error or no response from server
  if (!error.response) {
    return 'Cannot reach the server. Please check your connection and try again.';
  }

  // Standard ApiError structure: { message: "...", status: ..., error: "..." }
  const data = error.response.data;
  if (data && typeof data.message === 'string' && data.message.trim()) {
    return data.message;
  }

  return 'Something went wrong. Please try again.';
}

export function getFieldErrors(error) {
  const result = {};
  const fieldErrors = error?.response?.data?.fieldErrors;

  if (Array.isArray(fieldErrors)) {
    for (const item of fieldErrors) {
      if (item && item.field && typeof item.message === 'string') {
        result[item.field] = item.message;
      }
    }
  }

  return result;
}
