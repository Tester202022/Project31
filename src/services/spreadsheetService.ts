import * as XLSX from 'xlsx';

export interface SpreadsheetInvoice {
  number: number;
  status: string;
  orderId?: string;
  timestamp?: string; // Data/Hora na planilha
  reason?: string; // Motivo da rejeição
}

export const spreadsheetService = {
  async fetchInvoices(): Promise<SpreadsheetInvoice[]> {
    try {
      console.log('Initiating spreadsheet fetch from /api/spreadsheet...');
      const response = await fetch('/api/spreadsheet');
      
      if (!response.ok) {
        let errorMsg = `HTTP Error ${response.status}`;
        try {
          const errorText = await response.text();
          errorMsg += `: ${errorText}`;
        } catch (e) {}
        
        console.error('Spreadsheet fetch failed:', errorMsg);
        throw new Error(errorMsg);
      }

      const csvData = await response.text();
      console.log('Spreadsheet data received successfully. Characters:', csvData.length);
      
      if (csvData.includes('<!DOCTYPE html>') || csvData.includes('<html') || csvData.includes('google-signin')) {
        console.error('Invalid content type: Received HTML/Login page instead of CSV data.');
        throw new Error('A planilha retornou uma página de erro ou login (HTML) em vez de dados (CSV). Verifique se o documento está publicado como CSV.');
      }
      const workbook = XLSX.read(csvData, { type: 'string' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet);

      // Mapear as linhas para nossa interface de forma flexível
      // Tentamos detectar os nomes das colunas
      return rows.map(row => {
        // Encontrar o número da nota: procurar por colunas que pareçam com 'Número', 'Nota', 'NFe', '#'
        const numberKey = Object.keys(row).find(k => 
          k.toLowerCase().includes('número') || 
          k.toLowerCase().includes('nota') || 
          k.toLowerCase().includes('nfe') ||
          k === 'ID'
        );

        // Encontrar o status: 'Status', 'Situação', 'Resultado'
        const statusKey = Object.keys(row).find(k => 
          k.toLowerCase().includes('status') || 
          k.toLowerCase().includes('situação') || 
          k.toLowerCase().includes('aprovado') ||
          k.toLowerCase().includes('resultado')
        );

        // Encontrar motivo: 'Motivo', 'Erro', 'Mensagem'
        const reasonKey = Object.keys(row).find(k => 
          k.toLowerCase().includes('motivo') || 
          k.toLowerCase().includes('erro') || 
          k.toLowerCase().includes('mensagem') ||
          k.toLowerCase().includes('detalhe')
        );

        // Encontrar referência do pedido: 'Pedido', 'Referencia', 'Order'
        const orderKey = Object.keys(row).find(k => 
          k.toLowerCase().includes('pedido') || 
          k.toLowerCase().includes('referência') || 
          k.toLowerCase().includes('order')
        );

        // Encontrar timestamp: 'Data', 'Hora', 'Criado'
        const timestampKey = Object.keys(row).find(k => 
          k.toLowerCase().includes('data') || 
          k.toLowerCase().includes('hora') || 
          k.toLowerCase().includes('timestamp') ||
          k.toLowerCase().includes('created')
        );

        return {
          number: numberKey ? parseInt(row[numberKey]) : 0,
          status: statusKey ? String(row[statusKey]) : 'Desconhecido',
          orderId: orderKey ? String(row[orderKey]) : undefined,
          timestamp: timestampKey ? String(row[timestampKey]) : undefined,
          reason: reasonKey ? String(row[reasonKey]) : undefined
        };
      }).filter(inv => inv.number > 0);
    } catch (error) {
      console.error('Spreadsheet parse error:', error);
      return [];
    }
  }
};
