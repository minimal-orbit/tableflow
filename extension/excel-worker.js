importScripts('vendor/jszip.min.js', 'export.js');

self.onmessage = async ({data}) => {
  try {
    self.postMessage({file: await workbook(data)});
  } catch (error) {
    self.postMessage({error: error.message});
  }
};
