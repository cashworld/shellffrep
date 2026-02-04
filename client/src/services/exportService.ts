
export const exportToCSV = (data: any[], filename: string) => {
  if (!data || !data.length) return;
  
  // Get headers from first object keys
  const headers = Object.keys(data[0]);
  
  // Format rows
  const rows = data.map(row => 
    headers.map(fieldName => {
      const val = row[fieldName];
      // Escape quotes and wrap in quotes if contains comma
      const stringVal = String(val === undefined || val === null ? '' : val);
      return `"${stringVal.replace(/"/g, '""')}"`;
    }).join(',')
  );
  
  // Combine headers and rows
  const csvContent = [headers.join(','), ...rows].join('\n');
  
  downloadBlob(csvContent, filename, 'text/csv;charset=utf-8;');
};

export const downloadBlob = (content: string, filename: string, mimeType: string = 'text/plain') => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  // Ensure extension
  const extension = mimeType.includes('csv') ? '.csv' : '.txt';
  const finalFilename = filename.endsWith(extension) ? filename : `${filename}_${new Date().toISOString().split('T')[0]}${extension}`;
  
  link.setAttribute('download', finalFilename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
