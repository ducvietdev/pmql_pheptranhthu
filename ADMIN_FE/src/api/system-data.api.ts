import { apiClient } from './axios';

export const systemDataApi = {
  exportJson: () =>
    apiClient.get<Blob>('/system-data/export', {
      responseType: 'blob',
    }),

  backup: () => apiClient.post('/system-data/backup'),

  importJson: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post('/system-data/import', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
};
