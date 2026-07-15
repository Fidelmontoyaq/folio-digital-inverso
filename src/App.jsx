import React, { useState, useCallback } from 'react';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

export default function App() {
  const [filesList, setFilesList] = useState([]);
  const [isDragActive, setIsDragActive] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Manejar arrastrar y soltar
  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  }, []);

  // Procesar archivos seleccionados o arrastrados
  const handleFiles = useCallback((files) => {
    const pdfFiles = Array.from(files).filter(file => file.type === "application/pdf");
    
    const newFiles = pdfFiles.map(file => ({
      file,
      id: Math.random().toString(36).substr(2, 9),
      name: file.name,
      status: 'idle', // 'idle' | 'processing' | 'completed' | 'error'
      pageCount: null,
      resultBlobUrl: null
    }));

    setFilesList(prev => [...prev, ...newFiles]);

    // Leer número de páginas de manera asíncrona para cada archivo agregado
    newFiles.forEach(async (item) => {
      try {
        const arrayBuffer = await item.file.arrayBuffer();
        const pdfDoc = await PDFDocument.load(arrayBuffer);
        const count = pdfDoc.getPageCount();
        
        setFilesList(prev => prev.map(f => f.id === item.id ? { ...f, pageCount: count } : f));
      } catch (err) {
        setFilesList(prev => prev.map(f => f.id === item.id ? { ...f, status: 'error' } : f));
      }
    });
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFiles(e.dataTransfer.files);
    }
  }, [handleFiles]);

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFiles(e.target.files);
    }
  };

  // Eliminar archivo de la lista
  const removeFile = (id) => {
    setFilesList(prev => prev.filter(f => f.id !== id));
  };

  // Función núcleo para foliar un PDF individualmente
  const processSinglePDF = async (fileItem) => {
    try {
      setFilesList(prev => prev.map(f => f.id === fileItem.id ? { ...f, status: 'processing' } : f));

      const arrayBuffer = await fileItem.file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      const pages = pdfDoc.getPages();
      const totalPages = pages.length;

      const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const fontSize = 11;

      for (let i = 0; i < totalPages; i++) {
        const page = pages[i];
        const { width, height } = page.getSize();

        // Foliado inverso
        const folioInverso = totalPages - i;
        const text = `Pág. ${folioInverso}`;

        const textWidth = helveticaBold.widthOfTextAtSize(text, fontSize);
        const marginRight = 25;
        const marginTop = 20;

        page.drawText(text, {
          x: width - textWidth - marginRight,
          y: height - marginTop,
          size: fontSize,
          font: helveticaBold,
          color: rgb(0.3, 0.3, 0.3),
        });
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const downloadUrl = URL.createObjectURL(blob);

      setFilesList(prev => prev.map(f => f.id === fileItem.id ? { 
        ...f, 
        status: 'completed', 
        resultBlobUrl: downloadUrl 
      } : f));

      return { success: true, blob, name: fileItem.name.replace('.pdf', '_foliado.pdf'), downloadUrl };
    } catch (error) {
      setFilesList(prev => prev.map(f => f.id === fileItem.id ? { ...f, status: 'error' } : f));
      return { success: false };
    }
  };

  // Foliar todos los PDFs cargados de forma masiva
  const processAllFiles = async () => {
    setProcessing(true);
    for (const fileItem of filesList) {
      if (fileItem.status !== 'completed') {
        const result = await processSinglePDF(fileItem);
        if (result.success) {
          // Descarga automática de cada uno al terminar de procesarse
          const link = document.createElement('a');
          link.href = result.downloadUrl;
          link.download = result.name;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      }
    }
    setProcessing(false);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between p-6">
      
      {/* Header */}
      <header className="max-w-4xl mx-auto w-full text-center my-6">
        <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent">
          Foliador Digital Inverso
        </h1>
        <p className="text-slate-400 mt-2">
          Sube tus archivos PDF y aplica numeración descendente en la cabecera derecha de manera instantánea y segura.
        </p>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto w-full flex-grow flex flex-col gap-6">
        
        {/* Drag and Drop Zone */}
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => document.getElementById('file-upload').click()}
          className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-300 flex flex-col items-center justify-center min-h-[220px] ${
            isDragActive 
              ? 'border-blue-500 bg-blue-500/10 scale-[0.99]' 
              : 'border-slate-700 bg-slate-800/50 hover:border-slate-500'
          }`}
        >
          <input
            id="file-upload"
            type="file"
            multiple
            accept="application/pdf"
            className="hidden"
            onChange={handleFileInput}
          />
          <svg className={`w-14 h-14 mb-4 transition-transform ${isDragActive ? 'animate-bounce text-blue-400' : 'text-slate-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p className="text-lg font-medium text-slate-200">
            Arrastra tus documentos aquí o <span className="text-blue-400 underline">explora tus archivos</span>
          </p>
          <p className="text-xs text-slate-500 mt-2">Soporta múltiples archivos PDF</p>
        </div>

        {/* Lista de Archivos */}
        {filesList.length > 0 && (
          <div className="bg-slate-800/40 rounded-xl border border-slate-800 p-5">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-slate-200 text-lg">
                Archivos en cola ({filesList.length})
              </h3>
              <button
                onClick={processAllFiles}
                disabled={processing}
                className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-semibold py-2 px-5 rounded-lg text-sm transition shadow-lg shadow-blue-600/20"
              >
                {processing ? 'Foliando todo...' : 'Foliar y descargar todo'}
              </button>
            </div>

            <div className="divide-y divide-slate-800 max-h-[350px] overflow-y-auto pr-2">
              {filesList.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <svg className="w-8 h-8 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                      <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 012 0v4a1 1 0 11-2 0v-4zm3-3a1 1 0 00-1 1v5a1 1 0 102 0V8a1 1 0 00-1-1zm4 2a1 1 0 10-2 0v3a1 1 0 102 0V9z" clipRule="evenodd" />
                    </svg>
                    <div className="overflow-hidden">
                      <p className="text-sm font-medium text-slate-200 truncate">{item.name}</p>
                      <p className="text-xs text-slate-400">
                        {item.pageCount ? `${item.pageCount} páginas` : 'Calculando...'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    {item.status === 'processing' && (
                      <span className="text-xs text-blue-400 animate-pulse font-medium">Procesando...</span>
                    )}
                    {item.status === 'error' && (
                      <span className="text-xs text-red-400 font-medium">Error</span>
                    )}
                    {item.status === 'completed' && (
                      <span className="text-xs text-emerald-400 font-medium">¡Completado!</span>
                    )}

                    {item.status === 'completed' && item.resultBlobUrl ? (
                      <a
                        href={item.resultBlobUrl}
                        download={item.name.replace('.pdf', '_foliado.pdf')}
                        className="bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 text-xs px-3 py-1.5 rounded-md font-semibold transition"
                      >
                        Descargar
                      </a>
                    ) : (
                      <button
                        onClick={() => processSinglePDF(item)}
                        disabled={item.status === 'processing' || !item.pageCount}
                        className="bg-slate-700 hover:bg-slate-600 text-xs px-3 py-1.5 rounded-md text-slate-200 transition disabled:opacity-50"
                      >
                        Foliar individual
                      </button>
                    )}

                    <button
                      onClick={() => removeFile(item.id)}
                      className="text-slate-500 hover:text-red-400 p-1 rounded-md hover:bg-slate-800 transition"
                      title="Eliminar de la lista"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="text-center text-xs text-slate-600 py-4 mt-8 border-t border-slate-800/50 max-w-4xl mx-auto w-full">
        Seguridad garantizada. El procesamiento se ejecuta en el lado del cliente (tu navegador). Ningún documento se guarda en la red.
      </footer>
    </div>
  );
}