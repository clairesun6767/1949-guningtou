import { unitBadge } from "./homeReplayFlight.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
// Separate camera and ocean for the low-angle view. World units follow the hero terrain.
// Astronomy Engine topocentric horizon coordinates, 24.48 N 118.31 E.
// 15 minute samples from 1949-10-24 00:00 UTC+8, interpolated in horizon space.
const horizonSamples = [
  [-76.7, 9.56, -70.15, 272.12, 0.048],
  [-75.69, 24.54, -73.4, 273.98, 0.0485],
  [-73.93, 37, -76.64, 276.39, 0.0491],
  [-71.63, 46.83, -79.87, 279.86, 0.0496],
  [-68.97, 54.48, -83.05, 285.84, 0.0502],
  [-66.07, 60.52, -86.07, 300.23, 0.0507],
  [-63.01, 65.37, -88.02, 357.1, 0.0513],
  [-59.83, 69.36, -86.29, 59.4, 0.0518],
  [-56.58, 72.73, -83.3, 75.15, 0.0524],
  [-53.28, 75.63, -80.13, 81.47, 0.053],
  [-49.93, 78.17, -76.92, 85.07, 0.0535],
  [-46.55, 80.45, -73.69, 87.54, 0.0541],
  [-43.16, 82.52, -70.45, 89.45, 0.0547],
  [-39.74, 84.42, -67.21, 91.03, 0.0553],
  [-36.32, 86.2, -63.97, 92.42, 0.0558],
  [-32.89, 87.88, -60.73, 93.68, 0.0564],
  [-29.45, 89.49, -57.5, 94.86, 0.057],
  [-26.01, 91.04, -54.27, 95.98, 0.0576],
  [-22.58, 92.55, -51.05, 97.06, 0.0582],
  [-19.15, 94.03, -47.83, 98.12, 0.0588],
  [-15.72, 95.5, -44.62, 99.17, 0.0594],
  [-12.31, 96.96, -41.41, 100.22, 0.06],
  [-8.9, 98.43, -38.22, 101.27, 0.0606],
  [-5.51, 99.91, -35.03, 102.32, 0.0612],
  [-2.13, 101.42, -31.86, 103.39, 0.0618],
  [0.98, 102.96, -28.7, 104.48, 0.0624],
  [4.08, 104.55, -25.55, 105.59, 0.063],
  [7.29, 106.2, -22.42, 106.73, 0.0636],
  [10.52, 107.91, -19.3, 107.91, 0.0642],
  [13.73, 109.7, -16.21, 109.12, 0.0648],
  [16.91, 111.59, -13.13, 110.37, 0.0655],
  [20.05, 113.58, -10.08, 111.67, 0.0661],
  [23.14, 115.7, -7.05, 113.03, 0.0667],
  [26.18, 117.97, -4.06, 114.44, 0.0673],
  [29.16, 120.4, -1.09, 115.92, 0.068],
  [32.06, 123.02, 1.52, 117.46, 0.0686],
  [34.87, 125.85, 4.23, 119.09, 0.0692],
  [37.57, 128.92, 6.98, 120.81, 0.0699],
  [40.16, 132.27, 9.72, 122.61, 0.0705],
  [42.61, 135.92, 12.42, 124.53, 0.0712],
  [44.89, 139.9, 15.06, 126.55, 0.0718],
  [46.99, 144.24, 17.63, 128.7, 0.0725],
  [48.86, 148.96, 20.12, 130.98, 0.0731],
  [50.49, 154.05, 22.53, 133.4, 0.0738],
  [51.83, 159.5, 24.84, 135.98, 0.0744],
  [52.86, 165.27, 27.05, 138.72, 0.0751],
  [53.55, 171.3, 29.13, 141.63, 0.0758],
  [53.88, 177.48, 31.07, 144.72, 0.0764],
  [53.84, 183.71, 32.87, 148, 0.0771],
  [53.44, 189.87, 34.5, 151.46, 0.0778],
  [52.67, 195.85, 35.95, 155.1, 0.0784],
  [51.57, 201.56, 37.2, 158.91, 0.0791],
  [50.17, 206.94, 38.25, 162.88, 0.0798],
  [48.49, 211.95, 39.07, 166.98, 0.0805],
  [46.56, 216.58, 39.66, 171.2, 0.0811],
  [44.43, 220.84, 40, 175.48, 0.0818],
  [42.1, 224.75, 40.1, 179.8, 0.0825],
  [39.63, 228.33, 39.95, 184.11, 0.0832],
  [37.01, 231.61, 39.55, 188.37, 0.0839],
  [34.28, 234.63, 38.91, 192.56, 0.0846],
  [31.45, 237.42, 38.04, 196.62, 0.0853],
  [28.53, 239.99, 36.95, 200.55, 0.086],
  [25.54, 242.38, 35.65, 204.31, 0.0867],
  [22.49, 244.61, 34.16, 207.89, 0.0874],
  [19.39, 246.7, 32.5, 211.29, 0.0881],
  [16.24, 248.66, 30.67, 214.5, 0.0888],
  [13.05, 250.53, 28.7, 217.53, 0.0895],
  [9.84, 252.3, 26.6, 220.38, 0.0902],
  [6.61, 253.99, 24.38, 223.05, 0.0909],
  [3.4, 255.61, 22.06, 225.56, 0.0916],
  [0.37, 257.19, 19.64, 227.92, 0.0924],
  [-2.85, 258.72, 17.14, 230.13, 0.0931],
  [-6.23, 260.21, 14.56, 232.21, 0.0938],
  [-9.63, 261.68, 11.92, 234.16, 0.0945],
  [-13.04, 263.14, 9.23, 236.01, 0.0953],
  [-16.46, 264.59, 6.5, 237.74, 0.096],
  [-19.88, 266.05, 3.76, 239.38, 0.0967],
  [-23.32, 267.52, 1.09, 240.93, 0.0975],
  [-26.76, 269.02, -1.56, 242.39, 0.0982],
  [-30.19, 270.56, -4.52, 243.78, 0.0989],
  [-33.63, 272.17, -7.5, 245.1, 0.0997],
  [-37.07, 273.85, -10.51, 246.36, 0.1004],
  [-40.49, 275.63, -13.54, 247.55, 0.1012],
  [-43.91, 277.53, -16.6, 248.69, 0.1019],
  [-47.31, 279.61, -19.68, 249.78, 0.1027],
  [-50.69, 281.9, -22.77, 250.81, 0.1034],
  [-54.04, 284.47, -25.88, 251.81, 0.1042],
  [-57.35, 287.4, -29, 252.75, 0.1049],
  [-60.6, 290.83, -32.14, 253.66, 0.1057],
  [-63.77, 294.91, -35.28, 254.52, 0.1065],
  [-66.82, 299.9, -38.44, 255.34, 0.1072],
  [-69.71, 306.16, -41.61, 256.12, 0.108],
  [-72.35, 314.16, -44.78, 256.86, 0.1087],
  [-74.6, 324.51, -47.96, 257.55, 0.1095],
  [-76.27, 337.66, -51.14, 258.2, 0.1103],
  [-77.14, 353.34, -54.33, 258.79, 0.1111],
  [-77.04, 9.94, -57.52, 259.32, 0.1118],
  [-76, 25.22, -60.72, 259.76, 0.1126],
  [-74.2, 37.82, -63.92, 260.11, 0.1134],
  [-71.86, 47.67, -67.11, 260.32, 0.1142],
  [-69.17, 55.29, -70.31, 260.33, 0.115],
  [-66.25, 61.27, -73.51, 260.03, 0.1158],
  [-63.17, 66.06, -76.69, 259.21, 0.1165],
  [-59.98, 70, -79.86, 257.38, 0.1173],
  [-56.72, 73.32, -83, 253.22, 0.1181],
  [-53.4, 76.18, -85.99, 241.43, 0.1189],
  [-50.05, 78.69, -88.08, 189.83, 0.1197],
  [-46.67, 80.93, -86.54, 124.38, 0.1205],
  [-43.26, 82.98, -83.6, 109.2, 0.1213],
  [-39.85, 84.86, -80.49, 104.22, 0.1221],
  [-36.42, 86.62, -77.33, 102.1, 0.1229],
  [-32.99, 88.29, -74.15, 101.14, 0.1237],
  [-29.55, 89.88, -70.96, 100.76, 0.1245],
  [-26.11, 91.42, -67.78, 100.73, 0.1254],
  [-22.68, 92.91, -64.59, 100.91, 0.1262],
  [-19.25, 94.39, -61.41, 101.24, 0.127],
  [-15.83, 95.85, -58.23, 101.68, 0.1278],
  [-12.41, 97.3, -55.05, 102.2, 0.1286],
  [-9.01, 98.76, -51.88, 102.79, 0.1294],
  [-5.62, 100.24, -48.72, 103.44, 0.1303],
  [-2.25, 101.75, -45.56, 104.14, 0.1311],
  [0.87, 103.29, -42.42, 104.88, 0.1319],
  [3.96, 104.88, -39.28, 105.67, 0.1327],
  [7.16, 106.52, -36.15, 106.5, 0.1336],
  [10.39, 108.24, -33.03, 107.38, 0.1344],
  [13.59, 110.03, -29.93, 108.29, 0.1352],
  [16.76, 111.92, -26.84, 109.25, 0.1361],
  [19.89, 113.92, -23.77, 110.26, 0.1369],
  [22.98, 116.04, -20.72, 111.31, 0.1378],
  [26.01, 118.31, -17.69, 112.41, 0.1386],
  [28.97, 120.74, -14.68, 113.56, 0.1394],
  [31.86, 123.36, -11.69, 114.77, 0.1403],
  [34.66, 126.19, -8.74, 116.04, 0.1411],
  [37.36, 129.27, -5.81, 117.38, 0.142],
  [39.93, 132.61, -2.92, 118.78, 0.1428],
  [42.36, 136.26, -0.11, 120.26, 0.1437],
  [44.63, 140.23, 2.36, 121.82, 0.1445],
  [46.71, 144.56, 4.99, 123.47, 0.1454],
  [48.57, 149.25, 7.64, 125.21, 0.1463],
  [50.18, 154.31, 10.25, 127.05, 0.1471],
  [51.51, 159.73, 12.8, 129, 0.148],
  [52.53, 165.46, 15.29, 131.07, 0.1488],
  [53.21, 171.43, 17.71, 133.27, 0.1497],
  [53.54, 177.56, 20.03, 135.6, 0.1506],
  [53.49, 183.73, 22.27, 138.07, 0.1514],
  [53.09, 189.83, 24.39, 140.69, 0.1523],
  [52.33, 195.75, 26.4, 143.47, 0.1532],
  [51.24, 201.41, 28.27, 146.41, 0.1541],
  [49.84, 206.75, 30, 149.51, 0.1549],
  [48.17, 211.73, 31.58, 152.78, 0.1558],
  [46.26, 216.34, 32.98, 156.2, 0.1567],
  [44.13, 220.58, 34.2, 159.78, 0.1576],
  [41.82, 224.47, 35.22, 163.49, 0.1584],
  [39.35, 228.05, 36.03, 167.32, 0.1593],
  [36.75, 231.32, 36.62, 171.25, 0.1602],
  [34.03, 234.34, 36.99, 175.24, 0.1611],
  [31.21, 237.12, 37.13, 179.27, 0.162],
  [28.3, 239.69, 37.04, 183.3, 0.1629],
  [25.32, 242.08, 36.71, 187.3, 0.1638],
  [22.28, 244.31, 36.16, 191.24, 0.1647],
  [19.18, 246.4, 35.39, 195.09, 0.1656],
  [16.04, 248.37, 34.41, 198.82, 0.1665],
  [12.86, 250.23, 33.23, 202.41, 0.1674],
  [9.65, 252, 31.87, 205.86, 0.1683],
  [6.43, 253.69, 30.33, 209.15, 0.1692],
  [3.23, 255.31, 28.63, 212.27, 0.1701],
  [0.22, 256.89, 26.79, 215.23, 0.171],
  [-3.02, 258.41, 24.81, 218.03, 0.1719],
  [-6.4, 259.9, 22.71, 220.66, 0.1728],
  [-9.79, 261.37, 20.5, 223.15, 0.1737],
  [-13.2, 262.82, 18.2, 225.49, 0.1746],
  [-16.62, 264.26, 15.81, 227.69, 0.1755],
  [-20.04, 265.71, 13.34, 229.77, 0.1764],
  [-23.47, 267.18, 10.8, 231.72, 0.1774],
  [-26.91, 268.67, 8.21, 233.56, 0.1783],
  [-30.35, 270.2, 5.58, 235.29, 0.1792],
  [-33.79, 271.79, 2.94, 236.93, 0.1801],
  [-37.22, 273.45, 0.42, 238.48, 0.181],
  [-40.65, 275.21, -2.25, 239.94, 0.182],
  [-44.07, 277.1, -5.13, 241.32, 0.1829],
  [-47.48, 279.15, -8.04, 242.63, 0.1838],
  [-50.86, 281.42, -10.98, 243.87, 0.1847],
  [-54.22, 283.95, -13.94, 245.05, 0.1857],
  [-57.53, 286.85, -16.93, 246.16, 0.1866],
  [-60.79, 290.24, -19.95, 247.22, 0.1875],
  [-63.98, 294.28, -22.98, 248.21, 0.1885],
  [-67.05, 299.23, -26.03, 249.16, 0.1894],
  [-69.96, 305.45, -29.1, 250.05, 0.1903],
  [-72.62, 313.46, -32.18, 250.89, 0.1913],
  [-74.9, 323.88, -35.27, 251.67, 0.1922],
  [-76.61, 337.25, -38.38, 252.4, 0.1931],
  [-77.49, 353.3, -41.49, 253.07, 0.1941],
  [-77.38, 10.33, -44.61, 253.69, 0.195],
  [-76.31, 25.92, -47.74, 254.23, 0.196],
  [-74.47, 38.65, -50.88, 254.69, 0.1969],
  [-72.09, 48.52, -54.02, 255.07, 0.1979],
  [-69.37, 56.1, -57.16, 255.33, 0.1988],
  [-66.42, 62.02, -60.3, 255.45, 0.1998],
  [-63.32, 66.75, -63.44, 255.4, 0.2007],
  [-60.12, 70.64, -66.58, 255.09, 0.2017],
  [-56.85, 73.91, -69.71, 254.43, 0.2026],
  [-53.52, 76.73, -72.82, 253.23, 0.2036],
  [-50.16, 79.2, -75.91, 251.14, 0.2045],
  [-46.78, 81.42, -78.94, 247.45, 0.2055],
  [-43.37, 83.43, -81.86, 240.47, 0.2065],
  [-39.95, 85.29, -84.47, 225.59, 0.2074],
  [-36.52, 87.04, -86.1, 192.07, 0.2084],
  [-33.09, 88.68, -85.51, 148.9, 0.2093],
  [-29.65, 90.26, -83.26, 125.99, 0.2103],
  [-26.22, 91.79, -80.46, 115.86, 0.2113],
  [-22.78, 93.27, -77.48, 110.81, 0.2122],
  [-19.35, 94.74, -74.42, 108.02, 0.2132],
  [-15.93, 96.19, -71.32, 106.43, 0.2142],
  [-12.52, 97.64, -68.2, 105.52, 0.2151],
  [-9.12, 99.1, -65.07, 105.06, 0.2161],
  [-5.74, 100.57, -61.93, 104.88, 0.2171],
  [-2.37, 102.08, -58.79, 104.93, 0.2181],
  [0.77, 103.62, -55.66, 105.13, 0.219],
  [3.83, 105.2, -52.52, 105.45, 0.22],
  [7.04, 106.85, -49.39, 105.87, 0.221],
  [10.25, 108.56, -46.26, 106.38, 0.222],
  [13.45, 110.36, -43.14, 106.96, 0.223],
  [16.61, 112.25, -40.03, 107.61, 0.2239],
  [19.74, 114.24, -36.93, 108.32, 0.2249],
  [22.81, 116.37, -33.84, 109.08, 0.2259],
  [25.83, 118.64, -30.76, 109.9, 0.2269],
  [28.79, 121.07, -27.7, 110.77, 0.2279],
  [31.67, 123.69, -24.65, 111.69, 0.2289],
  [34.45, 126.53, -21.62, 112.67, 0.2298],
  [37.14, 129.6, -18.61, 113.7, 0.2308],
  [39.7, 132.95, -15.62, 114.79, 0.2318],
  [42.12, 136.59, -12.66, 115.94, 0.2328],
  [44.37, 140.55, -9.72, 117.16, 0.2338],
  [46.44, 144.86, -6.82, 118.44, 0.2348],
  [48.28, 149.53, -3.94, 119.79, 0.2358],
  [49.88, 154.57, -1.11, 121.23, 0.2368],
  [51.2, 159.95, 1.39, 122.74, 0.2378],
  [52.2, 165.63, 3.95, 124.34, 0.2388],
  [52.88, 171.56, 6.57, 126.03, 0.2398],
  [53.19, 177.63, 9.15, 127.82, 0.2408],
  [53.15, 183.74, 11.69, 129.73, 0.2418],
  [52.74, 189.78, 14.17, 131.74, 0.2428],
  [51.99, 195.65, 16.57, 133.88, 0.2438],
  [50.9, 201.27, 18.89, 136.16, 0.2448],
  [49.52, 206.57, 21.11, 138.57, 0.2458],
  [47.86, 211.51, 23.23, 141.12, 0.2468],
  [45.95, 216.1, 25.23, 143.83, 0.2478],
  [43.84, 220.32, 27.11, 146.69, 0.2488],
  [41.54, 224.2, 28.85, 149.71, 0.2498],
  [39.09, 227.76, 30.43, 152.89, 0.2508],
  [36.49, 231.04, 31.85, 156.23, 0.2518],
  [33.78, 234.05, 33.08, 159.71, 0.2529],
  [30.97, 236.83, 34.13, 163.33, 0.2539],
  [28.08, 239.4, 34.98, 167.06, 0.2549],
  [25.11, 241.79, 35.61, 170.89, 0.2559],
  [22.07, 244.02, 36.02, 174.8, 0.2569],
  [18.98, 246.11, 36.21, 178.74, 0.2579],
  [15.84, 248.07, 36.17, 182.69, 0.2589],
  [12.67, 249.93, 35.9, 186.63, 0.26],
  [9.47, 251.7, 35.41, 190.51, 0.261],
  [6.25, 253.39, 34.7, 194.31, 0.262],
  [3.06, 255.02, 33.78, 198.01, 0.263],
  [0.08, 256.59, 32.67, 201.58, 0.264],
  [-3.19, 258.11, 31.36, 205.01, 0.2651],
  [-6.56, 259.6, 29.89, 208.29, 0.2661],
  [-9.95, 261.06, 28.25, 211.42, 0.2671],
  [-13.36, 262.5, 26.46, 214.38, 0.2681],
  [-16.77, 263.94, 24.53, 217.19, 0.2692],
  [-20.2, 265.38, 22.49, 219.84, 0.2702],
  [-23.63, 266.84, 20.33, 222.35, 0.2712],
  [-27.06, 268.32, 18.07, 224.71, 0.2722],
  [-30.5, 269.84, 15.72, 226.94, 0.2733],
  [-33.94, 271.41, 13.29, 229.03, 0.2743],
  [-37.38, 273.06, 10.79, 231.01, 0.2753],
  [-40.81, 274.81, 8.23, 232.87, 0.2764],
  [-44.23, 276.67, 5.63, 234.63, 0.2774],
  [-47.64, 278.7, 3.01, 236.29, 0.2784],
  [-51.03, 280.93, 0.51, 237.86, 0.2795],
  [-54.39, 283.44, -2.13, 239.35, 0.2805],
  [-57.71, 286.3, -4.98, 240.75, 0.2815],
  [-60.98, 289.64, -7.87, 242.08, 0.2826],
  [-64.18, 293.64, -10.79, 243.34, 0.2836],
  [-67.27, 298.54, -13.74, 244.54, 0.2846],
  [-70.21, 304.73, -16.72, 245.67, 0.2857],
  [-72.89, 312.73, -19.72, 246.74, 0.2867],
  [-75.21, 323.22, -22.74, 247.76, 0.2878],
  [-76.94, 336.81, -25.78, 248.72, 0.2888],
  [-77.84, 353.25, -28.84, 249.63, 0.2898],
  [-77.72, 10.73, -31.91, 250.48, 0.2909],
  [-76.61, 26.63, -35, 251.28, 0.2919],
  [-74.73, 39.49, -38.1, 252.03, 0.293],
  [-72.32, 49.37, -41.21, 252.72, 0.294],
  [-69.57, 56.91, -44.33, 253.35, 0.2951],
  [-66.6, 62.77, -47.46, 253.91, 0.2961],
  [-63.48, 67.45, -50.59, 254.4, 0.2972],
  [-60.26, 71.28, -53.73, 254.8, 0.2982],
  [-56.98, 74.5, -56.87, 255.09, 0.2992],
  [-53.65, 77.27, -60.02, 255.24, 0.3003],
  [-50.28, 79.71, -63.16, 255.22, 0.3013],
  [-46.89, 81.9, -66.3, 254.97, 0.3024],
  [-43.48, 83.89, -69.44, 254.38, 0.3034],
  [-40.05, 85.72, -72.56, 253.27, 0.3045],
  [-36.62, 87.45, -75.66, 251.33, 0.3055],
  [-33.19, 89.08, -78.7, 247.89, 0.3066],
  [-29.75, 90.64, -81.65, 241.41, 0.3076],
  [-26.32, 92.15, -84.32, 227.6, 0.3087],
  [-22.88, 93.63, -86.11, 195.65, 0.3098],
  [-19.46, 95.09, -85.7, 150.83, 0.3108],
  [-16.04, 96.53, -83.5, 126.26, 0.3119],
  [-12.63, 97.97, -80.71, 115.62, 0.3129],
  [-9.23, 99.43, -77.72, 110.39, 0.314],
  [-5.85, 100.9, -74.65, 107.55, 0.315],
  [-2.49, 102.4, -71.54, 105.93, 0.3161],
  [0.66, 103.94, -68.4, 105.01, 0.3171],
  [3.71, 105.52, -65.26, 104.54, 0.3182],
  [6.9, 107.17, -62.11, 104.37, 0.3193],
  [10.11, 108.88, -58.96, 104.41, 0.3203],
  [13.3, 110.68, -55.81, 104.61, 0.3214],
  [16.46, 112.57, -52.65, 104.94, 0.3224],
  [19.58, 114.57, -49.51, 105.36, 0.3235],
  [22.65, 116.69, -46.37, 105.87, 0.3246],
  [25.66, 118.96, -43.23, 106.45, 0.3256],
  [28.6, 121.4, -40.1, 107.09, 0.3267],
  [31.47, 124.02, -36.98, 107.8, 0.3277],
  [34.24, 126.86, -33.87, 108.56, 0.3288],
  [36.92, 129.93, -30.77, 109.37, 0.3299],
  [39.46, 133.27, -27.69, 110.24, 0.3309],
  [41.87, 136.91, -24.62, 111.16, 0.332],
  [44.11, 140.86, -21.56, 112.13, 0.3331],
  [46.16, 145.15, -18.53, 113.16, 0.3341],
  [47.99, 149.81, -15.51, 114.24, 0.3352],
  [49.58, 154.81, -12.52, 115.39, 0.3363],
  [50.88, 160.16, -9.56, 116.6, 0.3373],
  [51.88, 165.8, -6.62, 117.87, 0.3384],
  [52.54, 171.67, -3.72, 119.22, 0.3395],
  [52.85, 177.69, -0.85, 120.64, 0.3405],
  [52.81, 183.74, 1.65, 122.15, 0.3416],
];
function celestial(minute) {
  const i = Math.floor(minute / 15),
    u = minute / 15 - i,
    a = horizonSamples[i],
    b = horizonSamples[i + 1];
  function direction(row, j) {
    const alt = (row[j] * Math.PI) / 180,
      az = (row[j + 1] * Math.PI) / 180;
    return new T.Vector3(
      Math.cos(alt) * Math.sin(az),
      Math.sin(alt),
      -Math.cos(alt) * Math.cos(az),
    );
  }
  return {
    sun: direction(a, 0).lerp(direction(b, 0), u).normalize(),
    moon: direction(a, 2).lerp(direction(b, 2), u).normalize(),
    phase: a[4] * (1 - u) + b[4] * u,
  };
}
const skyCode = `
uniform float clock, day, dawn, clouds, glint, motion, haze;
uniform vec3 lightDir,moonDir;uniform float lunar;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fb(vec2 p){
 float s=0.,a=.51;
 for(int i=0;i<5;i++){s+=a*noise2(p);p=mat2(1.6,1.23,-1.23,1.6)*p+7.;a*=.49;}
 return s;
}
vec3 horizon(){return mix(mix(vec3(.12,.205,.32),vec3(.73,.84,.88),day),vec3(.98,.72,.72),dawn);}
vec3 sunlight(){return mix(mix(vec3(.7,.86,1.),vec3(1.,.97,.83),day),vec3(1.,.83,.71),dawn);}
vec3 sky(vec3 d){
 float y=max(0.,d.y),s=max(dot(d,lightDir),0.);
 vec3 zen=mix(vec3(.014,.038,.095),vec3(.19,.47,.74),day);
 vec3 c=mix(horizon(),zen,1.-exp(-y*4.));
 c+=sunlight()*(pow(s,18.)*.23+pow(s,360.)*.32+smoothstep(.99977,.99983,s))*smoothstep(-.04,.01,lightDir.y);
 return c;
}
`;
export const waveCode = `
float wave(vec2 p,float t){
 return .39*sin(dot(p,vec2(.34,-.29))+t*1.53)+.21*sin(dot(p,vec2(.16,-.64))+t*1.94)+.085*sin(dot(p,vec2(.96,-.3))+t*2.8);
}
`;
const sharedVertex =
  "varying vec3 point;void main(){point=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);}";
export function createCinema({
  tideBands,
  boarding,
  lieyu,
  moving,
  ship,
  lin,
  south,
  locations,
  scene,
  renderer,
  controls,
  win,
  fleet,
  air,
  tanks,
  cliff,
  north,
  height,
  sun,
  hemi,
  smooth,
  beachZ,
  render,
}) {
  const $ = (s) => win.document.querySelector(s),
    V = (...v) => new T.Vector3(...v);
  const camera = new T.PerspectiveCamera(49, 1, 0.35, 7200);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enabled = false;
  orbit.minDistance = 14;
  orbit.maxDistance = 800;
  orbit.maxPolarAngle = 1.52;
  orbit.screenSpacePanning = false;
  let free = false,
    active = false;
  orbit.addEventListener("start", () => {
    if (active) {
      free = true;
      $("#follow").textContent = "回到導覽";
    }
  });
  orbit.addEventListener("change", () => {
    if (active && free) render();
  });
  const root = new T.Group();
  root.scale.set(1, 1 / scene.scale.y, 1 / scene.scale.z);
  scene.add(root);
  const uniforms = Object.fromEntries(
    ["clock", "day", "dawn", "clouds", "glint", "motion", "haze"].map((k) => [
      k,
      { value: 0 },
    ]),
  );
  uniforms.moonDir = { value: V(0, -1, 0) };
  uniforms.lunar = { value: 0 };
  uniforms.drop = { value: 0 };
  uniforms.lightDir = { value: V(1, 0.1, 0) };
  function surface(geometry, vertexShader, frag) {
    const obj = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader: skyCode + "varying vec3 point;" + frag,
        side: T.DoubleSide,
      }),
    );
    obj.frustumCulled = false;
    root.add(obj);
    return obj;
  }
  const dome = surface(
    new T.SphereGeometry(4900, 32, 18),
    sharedVertex,
    `
 void main(){
 vec3 d=normalize(point-cameraPosition);
 vec3 c=sky(d);
 if(moonDir.y>0.&&d.y>0.){
 vec3 towardSun=normalize(lightDir-moonDir*dot(lightDir,moonDir));
 vec2 disk=vec2(dot(d,towardSun),dot(d,cross(towardSun,moonDir)))/.012;
 float rr=dot(disk,disk);
 if(rr<1.&&dot(d,moonDir)>0.){
 float lit=2.*sqrt(lunar*(1.-lunar))*disk.x+(2.*lunar-1.)*sqrt(1.-rr);
 c+=vec3(.92,.93,.84)*smoothstep(-.035,.035,lit)*(1.-day*.8);
 }
 }
 vec2 uv=d.xz/(max(d.y,0.)+.085);
 vec2 drift=uv*1.37+clock*vec2(.076,-.042);float n=.7*fb(drift)+.3*fb(drift*1.8-vec2(.13,.095)*clock);
 float cloud=smoothstep(.55-clouds*.24,.84-clouds*.19,n)*smoothstep(.005,.1,d.y)*min(1.,clouds*3.);
 vec3 shade=mix(vec3(.066,.106,.17),vec3(.52,.61,.7),day)+sunlight()*(.86-n)*(.28+day+dawn);
 float veil=fb(drift*vec2(.64,1.84)+clock*.015);
 vec3 rose=mix(vec3(.51,.43,.69),vec3(.97,.54,.65),smoothstep(.17,.73,veil));
 vec3 silk=mix(rose,vec3(1.,.84,.66),smoothstep(.44,.83,n+.17*veil));
 float band=dawn*(1.-smoothstep(.18,.72,d.y));
 c=mix(c,mix(vec3(.49,.49,.75),silk,.78),band*(.29+.48*veil)*clouds);
 shade=mix(shade,silk*(.83+.22*veil),band*.91);
 c=mix(c,shade,cloud);
 vec2 cell=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)))*142.;
 float star=hash(floor(cell));
 float spark=1.-smoothstep(.025,.19+.14*fract(star*791.),length(fract(cell)-.5));
 c+=vec3(.88,.93,1.)*spark*step(.979,star)*(.78+.19*sin(clock*1.6+star*931.))*(1.-day)*(1.-dawn)*smoothstep(.006,.095,d.y)*(1.-.86*cloud);
 gl_FragColor=vec4(c,1.);
 }`,
  );
  const grid = new T.PlaneGeometry(2, 2, 240, 240);
  grid.rotateX(-Math.PI / 2);
  const pos = grid.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const spread = (a) => a * (86 + 2600 * Math.pow(a, 4));
    pos.setXYZ(i, spread(pos.getX(i)), 0, spread(pos.getZ(i)));
  }

  uniforms.hulls = {
    value: Array.from({ length: fleet.length }, () => new T.Vector3()),
  };
  uniforms.coastTint = { value: 1 };
  const tidalEdge = new Float32Array(512 * 4);
  for (let i = 0; i < 512; i++) {
    const z = beachZ(i) * scene.scale.z;
    tidalEdge[4 * i] = z;
  }
  const beachTexture = new T.DataTexture(
    tidalEdge,
    512,
    1,
    T.RGBAFormat,
    T.FloatType,
  );
  beachTexture.needsUpdate = true;
  uniforms.tidalEdge = { value: beachTexture };
  const ocean = surface(
    grid,
    "uniform float clock,motion,drop;" +
      waveCode +
      sharedVertex.replace(
        "gl_Position=",
        "point.y=-.52-drop+wave(point.xz,clock*motion)*motion*.69;gl_Position=",
      ),
    waveCode +
      `
 uniform sampler2D tidalEdge; uniform vec3 hulls[${fleet.length}]; uniform float coastTint;
 void main(){
 vec3 v=normalize(cameraPosition-point);
 float dist=distance(point,cameraPosition),t=clock*motion;
 vec2 p=point.xz;
 float z=wave(p,t);
 vec2 slope=vec2(wave(p+vec2(.19,0),t)-z,wave(p+vec2(0,.19),t)-z)/.19;
 vec2 q=p+vec2(1.1,-.85)*t;
 float shift=fb(q*.23);
 slope=slope*.53+vec2(shift-.48,fb(q*.37+14.)-.48)*.68;
 q+=shift*2.;
 float ripple=fb(q*vec2(.52,1.24))+.32*noise2(q*3.);
 slope+=vec2(ripple-.64,noise2(q*1.8)-.5)*.29;
 slope+=vec2(sin(dot(q,vec2(.42,2.47))+shift*5.),sin(dot(q,vec2(1.08,3.4))+ripple*3.))*.061;
 slope*=mix(.82,.18,smoothstep(.18,3.,length(fwidth(p))));
 vec3 n=normalize(vec3(-slope.x*motion,1.,-slope.y*motion));
 vec3 r=reflect(-v,n);
 float fresnel=pow(1.-max(0.,dot(v,n)),3.);
 vec3 sea=mix(vec3(.016,.061,.104),vec3(.037,.235,.27),day);
 vec3 c=mix(sea*(.73+.44*ripple),mix(horizon(),sky(r),.23),.12+.46*fresnel);
 float hot=max(0.,dot(r,lightDir));
 c+=sunlight()*glint*pow(hot,35.)*.145*smoothstep(0.,.08,lightDir.y);

 // Distort reflections of the nearest hulls along the reflected view ray.
 for(int i=0;i<${fleet.length};i++){
 vec2 rel=hulls[i].xy-p;
 float k=hulls[i].z;
 float forward=dot(rel,normalize(-v.xz));
 float side=abs(dot(rel,normalize(vec2(v.z,-v.x)))+slope.x*forward*.31);
 float vertical=forward*max(.025,v.y+.29*slope.y);
 float mask=(1.-smoothstep(3.*k,6.*k+.01,side))*(1.-smoothstep(6.*k,13.*k+.01,vertical))*step(.1,forward)*step(.01,k);
 c=mix(c,vec3(.065,.043,.049)+.025*ripple,mask*.73);
 }
 float coastZ=texture2D(tidalEdge,vec2(clamp(p.x/512.,0.,.999),.5)).r;
 float shallows=(1.-smoothstep(0.,68.,abs(coastZ-p.y)))*smoothstep(165.,200.,p.x)*(1.-smoothstep(460.,505.,p.x));
 c=mix(c,vec3(.12,.48,.41)*(.57+ripple*.57),coastTint*shallows*(.18+.4*day));
 c=mix(c,horizon(),smoothstep(270.,1650.,dist)*(.68+haze*.3));
 gl_FragColor=vec4(c,1.);
 }`,
  );
  const mist = new T.FogExp2();
  const baseH = hemi.intensity;
  let oldSun;
  function switchMode(on) {
    active = on;
    free = false;
    orbit.enabled = on;
    controls.enabled = !on;
    win.document.body.classList.toggle("cinema", on);
    $("#cinema").textContent = on ? "戰略地圖" : "沉浸視角";
    $("#cinema").setAttribute("aria-pressed", String(on));
  }
  const world = (p) => p.clone().multiply(scene.scale);
  function guide(s, pan) {
    const target = V(),
      offset = V();
    let title;
    if (s >= 10 && s < 16) {
      const tank = world(tanks[0].position),
        boat = world(fleet[12].o.position);
      target.lerpVectors(tank, boat, 0.43);
      target.y += 5;
      const span = tank.distanceTo(boat);
      offset.set(
        Math.max(86, span * 0.81),
        Math.max(38, span * 0.42),
        Math.max(42, span * 0.55),
      );
      title = "嚨口戰車排";
    } else if (s < 16 || (s >= 63 && s < 70)) {
      const i = s < 16 ? 7 : 1,
        boat = fleet[i].o,
        scale =
          s < 16
            ? Math.max(1.05, 1.95 / camera.aspect)
            : Math.max(0.8, boat.scale.x);
      target.copy(world(boat.position));
      target.y += 4 * scale;
      const a =
        s < 16
          ? 0.64 + (boat.rotation.y + 1.1 - 0.038 * s - 0.64) * smooth(s / 6)
          : boat.rotation.y + 0.9;
      offset
        .set(-Math.sin(a) * 42, 8 + 8 * smooth((s - 10) / 6), -Math.cos(a) * 42)
        .multiplyScalar(scale);

      if (s > 65 && s < 70) {
        const u = smooth((s - 65) / 2);
        target.lerp(world(V(225, 3, beachZ(225) + 7)), u);
        offset.lerp(V(22, 17, 33), u);
      }
      title = s < 4.2 ? "三地登船" : s < 16 ? "渡海船隊" : "增援船隊";
    } else if (s < 37) {
      const slide = smooth((((s - 16) * 69.8) / 47 - 2) / 28);
      target
        .copy(world(V(349, 5, 210)))
        .lerp(world(V(north[0], 5, north[1])), slide);
      offset.set(56, 55, -113);
      title = "北岸灘頭";
    } else if (s < 42.65) {
      const hull = world(ship.position),
        boats = world(fleet[7].o.position);
      const u = smooth((s - 39.1) / 2.18);
      target.lerpVectors(hull, boats, 0.045 + 0.94 * u);
      target.y += 5;
      offset
        .set(
          22 + 16 * u,
          23 + 28 * u + 70 * Math.sin(Math.PI * u),
          -87 - 52 * Math.sin(Math.PI * u),
        )
        .multiplyScalar(Math.max(1, 1.45 / camera.aspect));
      title = u < 0.5 ? "中榮艦 · 外海砲擊" : "灘頭船隊";
    } else if (s < 47 || (s >= 71 && s < 76)) {
      target.copy(world(air[0].position));
      target.y -= 12;
      target.x -= 9;
      offset.set(42, 23, -61);
      if (s < 47) {
        const u = smooth((s - 42.65) / 1.6);
        target.lerp(world(V(321, 11, 148)), u * 0.85);
        offset.lerp(V(170, 109, -78), u);
      }
      if (s >= 71) {
        target.copy(world(V(162, 15, 44)));
        offset.set(74, 64, -106);
      }
      title = s >= 71 ? "空中支援 · 落彈示意" : "空中支援";
    } else if (s < 63) {
      target.copy(world(tanks[0].position));
      target.y += 7;
      offset.set(42, 26, 54);
      title = "戰車排";
    } else {
      const [x, z] =
        s < 70
          ? [222, beachZ(222)]
          : s < 79
            ? north
            : [cliff[0], cliff[1] + 6 - 12 * smooth((s - 79) / 4)];
      target.copy(world(V(x, height(x, z) + 6, z)));
      offset.set(26, 34, -76);
      if (s > 83) offset.multiplyScalar(1 - 0.31 * smooth((s - 83) / 2.8));
      title = s < 70 ? "夜間增援" : "北山";
    }
    if (pan > 0) {
      target.lerp(world(V(590, 0, 385)), pan);
      offset.lerp(
        V(0, 1560, 900).multiplyScalar(Math.max(1, 1.55 / camera.aspect)),
        pan,
      );
      if (pan > 0.5) title = "全島砲火示意";
    }
    $("#lens").textContent = free ? "自由視角" : title;
    if (!free) {
      camera.position.copy(target).add(offset);
      orbit.target.copy(target);
      camera.lookAt(target);
    }
    camera.aspect = win.innerWidth / win.innerHeight;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  // Use the live perspective camera, including manual orbit, pan and zoom.
  const overlay = win.document.createElement("div");
  overlay.id = "fieldLabels";
  overlay.setAttribute("aria-hidden", "true");
  win.document.body.append(overlay);
  const labels = new Map();
  let lastTime = -1,
    lieyuAnchor = 0;
  function annotate(s) {
    const cut = Math.abs(s - lastTime) > 1;
    lastTime = s;
    const W = win.innerWidth,
      H = win.innerHeight;
    const occupied = ["#lens", "header", "#environment", "footer"].map((q) =>
      $(q).getBoundingClientRect(),
    );
    const limit = occupied[3].top - 6;
    if (W > 1440)
      occupied.push({ left: 0, top: 0, right: W * 0.35, bottom: H * 0.108 });
    const shown = new Set();
    function place(name, pos, color, range = 420) {
      const p = world(pos);
      if (p.distanceTo(camera.position) > range) return;
      p.project(camera);
      const island = name === "大嶝島" && s >= 11 && s < 16 && !free;
      if (island) {
        p.x = T.MathUtils.clamp(p.x, -0.86, 0.82);
        p.y = T.MathUtils.clamp(p.y, -0.55, 0.56);
      }
      if (Math.abs(p.z) > 1 || Math.abs(p.x) > 0.985 || Math.abs(p.y) > 1)
        return;
      const dock = name === "大嶝島" && !free && s < 4.15;
      const x = dock ? W * 0.065 : ((1 + p.x) * W) / 2,
        y = dock ? Math.max(128, H * 0.22) + 34 : ((1 - p.y) * H) / 2;
      if (y > limit + 8) return;
      let el = labels.get(name);
      if (!el) {
        el = win.document.createElement("span");
        unitBadge(el, name);
        el.style.setProperty("--accent", color);
        overlay.append(el);
        labels.set(name, el);
      }
      if (el.hidden || cut) el.labelOffset = null;
      el.classList.toggle(
        "landmark",
        color === gold && !name.includes("投降") && !name.includes("擱淺"),
      );
      el.hidden = false;
      const w = el.offsetWidth,
        h = el.offsetHeight;
      const slots = [
        [0, -34],
        [0, -69],
        [58, -42],
        [-58, -42],
        [0, -103],
        [84, -74],
        [-84, -74],
        [0, -137],
        [102, -110],
        [-102, -110],
      ];
      if (name === "北山斷崖")
        slots.unshift([-104, -146], [-86, -114], [0, -148]);
      if (el.labelOffset) slots.unshift(el.labelOffset);
      for (const [dx, dy] of slots) {
        const cx = Math.max(7 + w / 2, Math.min(W - w / 2 - 7, x + dx)),
          cy = y + dy;
        const left = cx - w / 2,
          top = cy - h / 2,
          right = left + w,
          bottom = top + h;
        if (
          (name !== "雙鯉湖" && (top < 8 || bottom > limit)) ||
          (name !== "雙鯉湖" &&
            occupied.some(
              (r) =>
                right + 6 > r.left &&
                left - 6 < r.right &&
                bottom + 5 > r.top &&
                top - 5 < r.bottom,
            ))
        )
          continue;
        occupied.push({ left, right, top, bottom });
        if (
          el.labelOffset &&
          (el.labelOffset[0] !== dx || el.labelOffset[1] !== dy)
        ) {
          el.animate(
            [
              {
                translate:
                  el.labelOffset[0] -
                  dx +
                  "px " +
                  (el.labelOffset[1] - dy) +
                  "px",
              },
              { translate: "0px 0px" },
            ],
            { duration: 190, easing: "ease-out" },
          );
        }
        el.labelOffset = [dx, dy];
        el.style.left = cx + "px";
        el.style.top = cy + "px";
        el.style.setProperty("--angle", Math.atan2(y - cy, x - cx) + "rad");
        const length = dock ? 0 : Math.hypot(y - cy, x - cx);
        el.style.setProperty("--length", length + "px");
        el.style.setProperty(
          "--edge",
          Math.min(
            (w * 0.5 * length) / (Math.abs(x - cx) || 0.001),
            (h * 0.5 * length) / (Math.abs(y - cy) || 0.001),
          ) + "px",
        );
        shown.add(name);
        return;
      }
      el.hidden = true;
    }
    const enemy = "#ff9277",
      roc = "#78caff",
      gold = "#ffda93";
    function follow(name, obj, y, color, range) {
      if (obj.visible)
        place(name, obj.position.clone().add(V(0, y, 0)), color, range);
    }
    if (s >= 48 && s < 86) place("雙鯉湖", V(134, 1.15, 60), gold, 950);
    if (s >= 11 && s < 16) {
      for (const [name, x, z] of [
        ["嚨口", 426, 238],
        ["觀音亭山", 366, 252],
        ["安岐", 244, 202],
        ["古寧頭", 172, -11],
        ["大嶝島", 267, -730],
      ])
        place(name, V(x, 5, z), gold, 2600);
    }
    if (s < 4.15) {
      for (const [i, { group }] of boarding.entries()) {
        if (i !== 7) continue;
        const men = group.children.filter((m) => m.visible);
        if (!group.visible || !men.length) continue;
        const man =
          men.findLast((m) => {
            const p = world(
              m.position.clone().multiplyScalar(group.scale.x),
            ).project(camera);
            return Math.abs(p.x) < 0.85 && Math.abs(p.y) < 0.57;
          }) || men[0];
        const pos = man.position.clone().multiplyScalar(group.scale.x);
        pos.y += 4.5;
        place(
          "共 " + [253, 251, 244][Math.floor(i / 5)] + "團",
          pos,
          enemy,
          190,
        );
      }
      place("大嶝島", V(258, 1, -660), gold, 230);
    }
    if (s >= 4.15 && s < 17) {
      for (const [i, name] of [
        [7, "大嶝島 · 第251團"],
        [2, "後村 · 第253團"],
        [12, "蓮河 · 第244團"],
      ])
        follow(name, fleet[i].o, 14, enemy, 540);
    } else if (s >= 63 && s < 69.5)
      follow("夜間增援 · 古寧頭東側", fleet[1].o, 13, enemy);
    if (s >= 83)
      place(
        "共軍投降",
        V(cliff[0], Math.max(0, height(...cliff)) + 20, cliff[1] - 10),
        gold,
      );
    follow(
      s < 47 ? "P-51 戰機" : s < 70 ? "C-47 · 照明彈" : "B-24 轟炸機",
      air[0],
      5,
      roc,
    );
    if (s >= 71 && s < 78) follow("P-47 戰機", air[1], 5, roc);
    follow("中榮艦", ship, 19, roc);
    if (s >= 10 && s < 71) follow("國 戰車排", tanks[0], 9, roc, 640);
    for (const u of moving)
      if (!(u.enemy && s >= 83))
        follow(u.tag.el.textContent, u.group, 7, u.enemy ? enemy : roc, 270);
    function landmark(name, [x, z], range = 345) {
      place(name, V(x, height(x, z) + 2, z), gold, range);
    }
    if (s >= 70) landmark("北山斷崖", [cliff[0] + 11, cliff[1] + 5]);
    if (s >= 15) {
      landmark("林厝", lin);
      landmark("北山", north);
      landmark("南山", south);
    }
    for (const [name, x, z, start, end] of locations)
      if (
        name !== "雙鯉湖" &&
        !name.includes("團") &&
        s >= (name === "嚨口" ? 16 : start) &&
        s < end
      ) {
        if (name === "太武山" || name === "金門島")
          place(name, V(x, name === "太武山" ? 53 : 5, z), gold, 1900);
        else landmark(name, [x, z], s < 16 ? 480 : 335);
      }
    if (s >= 30 && s < 37)
      place("退潮露灘 · 船隻擱淺", V(289, 1, beachZ(289) - 12), gold, 230);
    for (let i = 0; i < lieyu.length; i++) {
      const index = (lieyuAnchor + i) % lieyu.length;
      const [x, z] = lieyu[index];
      place("烈嶼", V(x, 7, z), gold, 2200);
      if (shown.has("烈嶼")) {
        lieyuAnchor = index;
        break;
      }
    }
    for (const [name, el] of labels) if (!shown.has(name)) el.hidden = true;
  }

  function draw(
    s,
    baseCamera,
    atmosphere,
    drop,
    minute,
    land,
    seconds,
    pan = 0,
  ) {
    uniforms.drop.value = drop;
    root.visible = active;
    atmosphere.visible = !active;
    if (active) {
      guide(s, pan);
      annotate(s);
    }
    fleet.forEach(({ o }, i) =>
      uniforms.hulls.value[i].set(
        o.position.x,
        o.position.z * scene.scale.z,
        o.visible ? o.scale.x : 0,
      ),
    );
    uniforms.coastTint.value = win.document.querySelector(
      "[data-env=coastalDepth]",
    ).checked
      ? 1
      : 0;
    const u = uniforms,
      t = win.performance.now() / 1000;
    const mode = $("#light").value,
      auto = mode === "auto";
    const astro = celestial(minute);
    const day = auto
      ? smooth((astro.sun.y + 0.105) / 0.285)
      : mode === "T1"
        ? 0.35
        : 1;
    const dawn = auto
      ? smooth((astro.sun.y + 0.17) / 0.15) *
        (1 - smooth((astro.sun.y - 0.02) / 0.26))
      : mode === "T1"
        ? 0.94
        : 0;
    if (land) {
      land.windows.visible = day < 0.72;
      land.windows.material.uniforms.night.value = 1 - day;
      land.windows.material.uniforms.clock.value = s;
    }
    if (land)
      land.treeMaterial.color.setRGB(
        0.26 + 0.8 * day + 0.24 * dawn,
        0.32 + 0.76 * day,
        0.44 + 0.52 * day,
      );
    u.moonDir.value.copy(astro.moon);
    u.lunar.value = astro.phase;
    if (!active) {
      for (const band of tideBands) band.material.uniforms.brightness.value = 1;
      sun.position.sub(sun.target.position);
      sun.target.position.copy(controls.target);
      sun.position.normalize().multiplyScalar(430).add(sun.target.position);
      land?.showWoodlot(controls.target);
      renderer.render(scene, baseCamera);
      return;
    }
    const enabled = (id) => ($("[data-env=" + id + "]").checked ? 1 : 0);
    u.day.value = day;
    u.dawn.value = dawn;
    u.clock.value = t;
    u.motion.value =
      enabled("oceanMotion") * Number($("#surface").value === "live");
    u.glint.value = enabled("sunGlint");
    for (const band of tideBands) {
      const b = band.material.uniforms;
      b.brightness.value = day;
      b.twilight.value = dawn;
      b.motion.value = u.motion.value;
      b.clock.value = t;
    }
    u.clouds.value =
      enabled("clouds") *
      ({ W0: 0.24, W1: 0.63, W2: 1 }[$("#weather").value] || 0.6);
    u.haze.value = enabled("fog") * Math.min(1, +$("#density").value / 70);
    u.lightDir.value.copy(
      auto ? astro.sun : V(-0.55, mode === "T1" ? 0.09 : 0.77, 0.3).normalize(),
    );
    dome.position.copy(camera.position);
    ocean.position.set(
      Math.floor(camera.position.x),
      0,
      Math.floor(camera.position.z),
    );
    const fog = scene.fog;
    mist.color.setRGB(
      0.12 + 0.45 * day,
      0.18 + 0.49 * day,
      0.3 + 0.43 * day,
      T.SRGBColorSpace,
    );
    mist.density = 0.0027 * u.haze.value;
    scene.fog = mist;
    oldSun = sun.color.clone();
    const strength = sun.intensity,
      oldDirection = sun.position.clone();
    const previousTarget = sun.target.position.clone();
    sun.target.position.copy(orbit.target);
    sun.position.copy(u.lightDir.value);
    if (sun.position.y < 0.04)
      sun.position.copy(astro.moon.y > 0.08 ? astro.moon : V(-0.6, 0.6, -0.35));
    sun.position.y = Math.max(0.35, sun.position.y);
    sun.position.normalize().multiplyScalar(430).add(sun.target.position);
    sun.color
      .set(0xaac8ff)
      .lerp(new T.Color(0xfff2d9), day)
      .lerp(new T.Color(0xffcdc4), dawn);
    sun.intensity = 0.96 + day * 1.33;
    hemi.intensity = baseH * (0.56 + day * 0.44);
    const savedShadow = sun.shadow.intensity;
    // Keep the astronomical night and dawn transitions while grading daylight.
    sun.shadow.intensity = 0.78;
    const key = day * (1 - dawn);
    const airView = smooth((s - 69) / 1.5) * (1 - smooth((s - 76) / 2));
    const fleetView =
      smooth((seconds - 51) / 2) * (1 - smooth((seconds - 61.4) / 1.5));
    mist.density =
      (1 - 0.985 * pan) *
      (0.0027 + 0.0031 * key) *
      u.haze.value *
      (1 - 0.94 * smooth((seconds - 108) / 4)) *
      (1 - 0.81 * airView) *
      (1 - 0.89 * fleetView) *
      (0.23 + 0.77 * smooth((seconds - 5) / 4));
    mist.color.lerp(new T.Color(0xb4c5cb), key);
    sun.position.lerp(orbit.target.clone().add(V(-289, 324, -98)), key);
    sun.color.lerp(new T.Color(0xffe6ba), key);
    sun.intensity += 0.89 * key;
    hemi.intensity += baseH * 0.02 * key;
    land?.showWoodlot(orbit.target);
    renderer.render(scene, camera);
    sun.shadow.intensity = savedShadow;
    sun.target.position.copy(previousTarget);
    sun.intensity = strength;
    sun.color.copy(oldSun);
    sun.position.copy(oldDirection);
    hemi.intensity = baseH;
    scene.fog = fog;
  }
  return {
    draw,
    camera,
    get free() {
      return free;
    },
    switchMode,
    get active() {
      return active;
    },
    reset() {
      free = false;
    },
    dispose() {
      overlay.remove();
      beachTexture.dispose();
      orbit.dispose();
    },
  };
}
