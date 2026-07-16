import { Font } from '@react-pdf/renderer';

Font.register({
  family: 'NotoSansSC',
  fonts: [
    { src: '/fonts/NotoSansSC-Regular.woff' },
    { src: '/fonts/NotoSansSC-Bold.woff', fontWeight: 'bold' },
  ],
});
