import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const LANGUAGE_KEY = 'samis-language';
const languages = ['en', 'gu', 'hi'];

const translations = Object.fromEntries([
  ['Language', 'ભાષા', 'भाषा'],
  ['Dashboard', 'ડેશબોર્ડ', 'डैशबोर्ड'],
  ['Farmers', 'ખેડૂતો', 'किसान'],
  ['Land', 'જમીન', 'भूमि'],
  ['Crops', 'પાક', 'फसलें'],
  ['Finance', 'નાણાંકીય વ્યવસ્થા', 'वित्त'],
  ['Market Prices', 'બજાર ભાવ', 'बाज़ार भाव'],
  ['Weather', 'હવામાન', 'मौसम'],
  ['AI Recommendations', 'AI ભલામણો', 'AI सुझाव'],
  ['Disease Detection', 'રોગ ઓળખ', 'रोग पहचान'],
  ['Crop Yield Prediction', 'પાક ઉત્પાદન અનુમાન', 'फसल उपज अनुमान'],
  ['Fertilizer Recommendation', 'ખાતરની ભલામણ', 'उर्वरक सुझाव'],
  ['Farming Calendar', 'ખેતીનું કૅલેન્ડર', 'खेती कैलेंडर'],
  ['Notifications', 'સૂચનાઓ', 'सूचनाएँ'],
  ['WORKSPACE', 'કાર્યક્ષેત્ર', 'कार्य क्षेत्र'],
  ['AGRICULTURE INTELLIGENCE PLATFORM', 'કૃષિ બુદ્ધિમત્તા પ્લેટફોર્મ', 'कृषि बुद्धिमत्ता प्लेटफ़ॉर्म'],
  ['Sign out', 'સાઇન આઉટ', 'साइन आउट'],
  ['Welcome to your farm command centre.', 'તમારા ખેતી વ્યવસ્થાપન કેન્દ્રમાં સ્વાગત છે.', 'आपके कृषि प्रबंधन केंद्र में स्वागत है।'],
  ['Manage farmer records, monitor crop activity and explore data-driven tools.', 'ખેડૂતની માહિતી સંભાળો, પાકની પ્રવૃત્તિ જુઓ અને ડેટા આધારિત સાધનોનો ઉપયોગ કરો.', 'किसान रिकॉर्ड प्रबंधित करें, फसल गतिविधि देखें और डेटा-आधारित टूल का उपयोग करें।'],
  ['SYSTEM OVERVIEW', 'સિસ્ટમની ઝાંખી', 'सिस्टम का अवलोकन'],
  ['Total income', 'કુલ આવક', 'कुल आय'],
  ['Total expenses', 'કુલ ખર્ચ', 'कुल खर्च'],
  ['Expenses', 'ખર્ચ', 'खर्च'],
  ['Net profit', 'ચોખ્ખો નફો', 'शुद्ध लाभ'],
  ['Registered farmers', 'નોંધાયેલા ખેડૂતો', 'पंजीकृत किसान'],
  ['Land records', 'જમીનના રેકોર્ડ', 'भूमि रिकॉर्ड'],
  ['Crop records', 'પાકના રેકોર્ડ', 'फसल रिकॉर्ड'],
  ['Total land area', 'કુલ જમીન ક્ષેત્રફળ', 'कुल भूमि क्षेत्रफल'],
  ['acres', 'એકર', 'एकड़'],
  ['Crop-wise financial performance', 'પાક મુજબ નાણાકીય કામગીરી', 'फसल-वार वित्तीय प्रदर्शन'],
  ['Income, expenses and net profit based on entries explicitly linked to each crop.', 'દરેક પાક સાથે સ્પષ્ટ રીતે જોડાયેલી આવક, ખર્ચ અને ચોખ્ખા નફાના આધારે.', 'प्रत्येक फसल से स्पष्ट रूप से जुड़ी आय, खर्च और शुद्ध लाभ के आधार पर।'],
  ['Farm performance analytics', 'ખેતીની કામગીરીનું વિશ્લેષણ', 'खेती प्रदर्शन विश्लेषण'],
  ['Compare land use, crop progress, financial performance and local weather.', 'જમીનનો ઉપયોગ, પાકની પ્રગતિ, નાણાકીય કામગીરી અને સ્થાનિક હવામાનની તુલના કરો.', 'भूमि उपयोग, फसल प्रगति, वित्तीय प्रदर्शन और स्थानीय मौसम की तुलना करें।'],
  ['Land area by plot', 'ખેતર મુજબ જમીન ક્ષેત્રફળ', 'खेत के अनुसार भूमि क्षेत्रफल'],
  ['Registered land area in acres.', 'નોંધાયેલી જમીનનું ક્ષેત્રફળ એકરમાં.', 'पंजीकृत भूमि का क्षेत्रफल एकड़ में।'],
  ['Land area', 'જમીન ક્ષેત્રફળ', 'भूमि क्षेत्रफल'],
  ['No land records to compare yet.', 'તુલના કરવા માટે હજી જમીનના રેકોર્ડ નથી.', 'तुलना करने के लिए अभी भूमि रिकॉर्ड नहीं हैं।'],
  ['Crop progress', 'પાકની પ્રગતિ', 'फसल प्रगति'],
  ['Registered crops by their current status.', 'હાલની સ્થિતિ મુજબ નોંધાયેલા પાક.', 'वर्तमान स्थिति के अनुसार पंजीकृत फसलें।'],
  ['No crop records to analyze yet.', 'વિશ્લેષણ કરવા માટે હજી પાકના રેકોર્ડ નથી.', 'विश्लेषण करने के लिए अभी फसल रिकॉर्ड नहीं हैं।'],
  ['Recent local weather', 'તાજેતરનું સ્થાનિક હવામાન', 'हाल का स्थानीय मौसम'],
  ['Latest available observations for your area.', 'તમારા વિસ્તાર માટે ઉપલબ્ધ તાજેતરનાં નિરીક્ષણો.', 'आपके क्षेत्र के लिए उपलब्ध नवीनतम अवलोकन।'],
  ['No relevant weather observations yet.', 'હજી સંબંધિત હવામાન નિરીક્ષણો નથી.', 'अभी कोई संबंधित मौसम अवलोकन नहीं है।'],
  ['Loading analytics…', 'વિશ્લેષણ લોડ થઈ રહ્યું છે…', 'विश्लेषण लोड हो रहा है…'],
  ['Crop-wise profit / loss', 'પાક મુજબ નફો / નુકસાન', 'फसल-वार लाभ / हानि'],
  ['Based on income and expenses explicitly linked to each crop.', 'દરેક પાક સાથે જોડાયેલી આવક અને ખર્ચના આધારે.', 'प्रत्येक फसल से जुड़ी आय और खर्च के आधार पर।'],
  ['Loading chart…', 'ચાર્ટ લોડ થઈ રહ્યો છે…', 'चार्ट लोड हो रहा है…'],
  ['Loading crop financials…', 'પાકની નાણાકીય માહિતી લોડ થઈ રહી છે…', 'फसल का वित्तीय विवरण लोड हो रहा है…'],
  ['No crop-linked income or expenses yet. Link finance entries to crops to see the chart.', 'હજુ પાક સાથે જોડાયેલી આવક કે ખર્ચ નથી. ચાર્ટ જોવા માટે નાણાકીય નોંધો પાક સાથે જોડો.', 'अभी तक फसल से जुड़ी आय या खर्च नहीं है। चार्ट देखने के लिए वित्त प्रविष्टियों को फसल से जोड़ें।'],
  ['Profit / loss', 'નફો / નુકસાન', 'लाभ / हानि'],
  ['Getting started', 'શરૂઆત કરો', 'शुरुआत करें'],
  ['Use the workspace menu to add your first farm records.', 'તમારા ખેતીના પ્રથમ રેકોર્ડ ઉમેરવા કાર્યક્ષેત્ર મેનૂનો ઉપયોગ કરો.', 'अपने खेत के पहले रिकॉर्ड जोड़ने के लिए कार्य क्षेत्र मेनू का उपयोग करें।'],
  ['Refresh data', 'માહિતી ફરી લોડ કરો', 'डेटा रीफ़्रेश करें'],
  ['Register a farmer', 'ખેડૂતની નોંધણી કરો', 'किसान पंजीकृत करें'],
  ['Add land details', 'જમીનની વિગતો ઉમેરો', 'भूमि का विवरण जोड़ें'],
  ['Track crop activity', 'પાકની પ્રવૃત્તિ નોંધો', 'फसल गतिविधि दर्ज करें'],
  ['Review finances', 'નાણાકીય માહિતી જુઓ', 'वित्तीय जानकारी देखें'],
  ['Checking your sign-in…', 'તમારી સાઇન-ઇન માહિતી તપાસી રહ્યા છીએ…', 'आपका साइन-इन जाँचा जा रहा है…'],
  ['Create farmer account', 'ખેડૂત ખાતું બનાવો', 'किसान खाता बनाएँ'],
  ['Sign in', 'સાઇન ઇન', 'साइन इन'],
  ['Register to manage your farm records.', 'તમારા ખેતીના રેકોર્ડ સંચાલિત કરવા નોંધણી કરો.', 'अपने खेत के रिकॉर्ड प्रबंधित करने के लिए पंजीकरण करें।'],
  ['Farmers and administrators can sign in to their dashboard.', 'ખેડૂતો અને સંચાલકો તેમના ડેશબોર્ડમાં સાઇન ઇન કરી શકે છે.', 'किसान और व्यवस्थापक अपने डैशबोर्ड में साइन इन कर सकते हैं।'],
  ['Full name', 'પૂરું નામ', 'पूरा नाम'],
  ['Phone (optional)', 'ફોન (વૈકલ્પિક)', 'फ़ोन (वैकल्पिक)'],
  ['Village', 'ગામ', 'गाँव'],
  ['District', 'જિલ્લો', 'ज़िला'],
  ['Email', 'ઈમેઇલ', 'ईमेल'],
  ['Email or admin username', 'ઈમેઇલ અથવા સંચાલકનું વપરાશકર્તા નામ', 'ईमेल या व्यवस्थापक उपयोगकर्ता नाम'],
  ['Password', 'પાસવર્ડ', 'पासवर्ड'],
  ['Please wait…', 'કૃપા કરીને રાહ જુઓ…', 'कृपया प्रतीक्षा करें…'],
  ['Create account', 'ખાતું બનાવો', 'खाता बनाएँ'],
  ['Already have an account?', 'પહેલેથી ખાતું છે?', 'क्या आपका पहले से खाता है?'],
  ['New to SAMIS?', 'SAMIS પર નવા છો?', 'SAMIS पर नए हैं?'],
  ['Register', 'નોંધણી કરો', 'पंजीकरण करें'],
  ['Notifications', 'સૂચનાઓ', 'सूचनाएँ'],
  ['unread', 'વાંચ્યા વગરની', 'अपठित'],
  ['Activity reminders and weather advisories for your farm.', 'તમારા ખેતર માટે પ્રવૃત્તિ યાદ અપાવણીઓ અને હવામાન સૂચનાઓ.', 'आपके खेत के लिए गतिविधि अनुस्मारक और मौसम सलाह।'],
  ['View all', 'બધી જુઓ', 'सभी देखें'],
  ['No notifications at this time.', 'હાલમાં કોઈ સૂચના નથી.', 'अभी कोई सूचना नहीं है।'],
  ['Mark as read', 'વાંચેલી તરીકે ચિહ્નિત કરો', 'पढ़ा हुआ चिह्नित करें'],
  ['Alerts refresh when the dashboard loads: incomplete activities due today or tomorrow, plus same-day local weather readings at 40 °C or 50 mm rainfall. Inventory alerts need an inventory module, which SAMIS does not currently have.', 'ડેશબોર્ડ લોડ થાય ત્યારે સૂચનાઓ તપાસાય છે: આજે અથવા કાલે બાકી પ્રવૃત્તિઓ અને એ જ દિવસના સ્થાનિક હવામાનમાં 40 °C તાપમાન અથવા 50 મિમી વરસાદ. SAMISમાં હાલમાં ઇન્વેન્ટરી વ્યવસ્થા નથી, તેથી સ્ટોક સૂચનાઓ ઉપલબ્ધ નથી.', 'डैशबोर्ड खुलने पर सूचनाएँ जाँची जाती हैं: आज या कल की अधूरी गतिविधियाँ और उसी दिन का स्थानीय मौसम 40 °C तापमान या 50 मिमी वर्षा। SAMIS में अभी इन्वेंटरी मॉड्यूल नहीं है, इसलिए स्टॉक अलर्ट उपलब्ध नहीं हैं।'],
  ['No notifications at this time.', 'હાલમાં કોઈ સૂચના નથી.', 'अभी कोई सूचना नहीं है।'],
  ['Name', 'નામ', 'नाम'],
  ['Email', 'ઈમેઇલ', 'ईमेल'],
  ['Phone', 'ફોન', 'फ़ोन'],
  ['Village / district', 'ગામ / જિલ્લો', 'गाँव / ज़िला'],
  ['Update farmer details', 'ખેડૂતની વિગતો સુધારો', 'किसान का विवरण अपडेट करें'],
  ['Edit', 'સંપાદિત કરો', 'संपादित करें'],
  ['Cancel', 'રદ કરો', 'रद्द करें'],
  ['Save changes', 'ફેરફારો સાચવો', 'बदलाव सहेजें'],
  ['Registered farmers', 'નોંધાયેલા ખેડૂતો', 'पंजीकृत किसान'],
  ['No farmer profiles yet.', 'હજુ ખેડૂતની પ્રોફાઇલ નથી.', 'अभी किसान प्रोफ़ाइल नहीं है।'],
  ['My farmer profile', 'મારી ખેડૂત પ્રોફાઇલ', 'मेरी किसान प्रोफ़ाइल'],
  ['Loading records…', 'રેકોર્ડ લોડ થઈ રહ્યા છે…', 'रिकॉर्ड लोड हो रहे हैं…'],
  ['Actions', 'ક્રિયાઓ', 'कार्रवाई'],
  ['Delete', 'કાઢી નાખો', 'हटाएँ'],
  ['Select a farmer', 'ખેડૂત પસંદ કરો', 'किसान चुनें'],
  ['Analyze a leaf photograph', 'પાંદડાના ફોટાનું વિશ્લેષણ કરો', 'पत्ती की तस्वीर का विश्लेषण करें'],
  ['Upload a clear image of one leaf in natural light.', 'કુદરતી પ્રકાશમાં એક પાંદડાનો સ્પષ્ટ ફોટો અપલોડ કરો.', 'प्राकृतिक रोशनी में एक पत्ती की स्पष्ट तस्वीर अपलोड करें।'],
  ['Select a crop', 'પાક પસંદ કરો', 'फसल चुनें'],
  ['Selected leaf preview', 'પસંદ કરેલા પાંદડાનો પૂર્વાવલોકન', 'चुनी गई पत्ती का पूर्वावलोकन'],
  ['Maximum file size: 10 MB. JPG, PNG, and WebP images are accepted.', 'મહત્તમ ફાઇલ કદ: 10 MB. JPG, PNG અને WebP છબીઓ સ્વીકાર્ય છે.', 'अधिकतम फ़ाइल आकार: 10 MB। JPG, PNG और WebP छवियाँ स्वीकार्य हैं।'],
  ['Prediction and treatment guidance', 'અનુમાન અને સારવાર માર્ગદર્શન', 'अनुमान और उपचार मार्गदर्शन'],
  ['Select a crop and upload a photograph to see the analysis.', 'વિશ્લેષણ જોવા પાક પસંદ કરો અને ફોટો અપલોડ કરો.', 'विश्लेषण देखने के लिए फसल चुनें और तस्वीर अपलोड करें।'],
  ['VISUAL SCREENING RESULT', 'દૃશ્ય તપાસનું પરિણામ', 'दृश्य जाँच परिणाम'],
  ['Possible treatments', 'સંભવિત સારવાર', 'संभावित उपचार'],
  ['Analyzing photograph…', 'ફોટાનું વિશ્લેષણ થઈ રહ્યું છે…', 'तस्वीर का विश्लेषण हो रहा है…'],
  ['Detect disease', 'રોગ તપાસો', 'रोग पहचानें'],
  ['Enter farm and weather details', 'ખેતર અને હવામાનની વિગતો દાખલ કરો', 'खेत और मौसम का विवरण दर्ज करें'],
  ['Provide crop, land area, soil pH, and current or seasonal weather values.', 'પાક, જમીનનું ક્ષેત્રફળ, જમીનનું pH અને વર્તમાન અથવા મોસમી હવામાનની માહિતી આપો.', 'फसल, भूमि क्षेत्रफल, मिट्टी का pH और वर्तमान या मौसमी मौसम का विवरण दें।'],
  ['Crop name', 'પાકનું નામ', 'फसल का नाम'],
  ['e.g. Rice, Wheat, Maize', 'દા.ત. ડાંગર, ઘઉં, મકાઈ', 'जैसे धान, गेहूँ, मक्का'],
  ['Land area (acres)', 'જમીનનું ક્ષેત્રફળ (એકર)', 'भूमि क्षेत्रफल (एकड़)'],
  ['Soil pH', 'જમીનનું pH', 'मिट्टी का pH'],
  ['Temperature (°C)', 'તાપમાન (°C)', 'तापमान (°C)'],
  ['Rainfall (mm)', 'વરસાદ (મિમી)', 'वर्षा (मिमी)'],
  ['Humidity (%)', 'ભેજ (%)', 'आर्द्रता (%)'],
  ['Yield prediction', 'ઉત્પાદનનું અનુમાન', 'उपज का अनुमान'],
  ['Submit farm details to view the estimated yield and production.', 'અંદાજિત ઉપજ અને ઉત્પાદન જોવા ખેતરની વિગતો મોકલો.', 'अनुमानित उपज और उत्पादन देखने के लिए खेत का विवरण भेजें।'],
  ['Expected production', 'અંદાજિત ઉત્પાદન', 'अनुमानित उत्पादन'],
  ['quintals', 'ક્વિન્ટલ', 'क्विंटल'],
  ['Estimated yield', 'અંદાજિત ઉપજ', 'अनुमानित उपज'],
  ['quintals / acre', 'ક્વિન્ટલ / એકર', 'क्विंटल / एकड़'],
  ['Analysis', 'વિશ્લેષણ', 'विश्लेषण'],
  ['Predicting…', 'અનુમાન થઈ રહ્યું છે…', 'अनुमान लगाया जा रहा है…'],
  ['Predict crop yield', 'પાકની ઉપજનું અનુમાન કરો', 'फसल की उपज का अनुमान लगाएँ'],
  ['Soil and crop details', 'જમીન અને પાકની વિગતો', 'मिट्टी और फसल का विवरण'],
  ['Choose registered land and a crop recorded on that land.', 'નોંધાયેલી જમીન અને તેના પર નોંધાયેલ પાક પસંદ કરો.', 'पंजीकृत भूमि और उस पर दर्ज फसल चुनें।'],
  ['Select land', 'જમીન પસંદ કરો', 'भूमि चुनें'],
  ['Select a crop on this land', 'આ જમીન પરનો પાક પસંદ કરો', 'इस भूमि पर दर्ज फसल चुनें'],
  ['No crop is recorded for this land. Add a crop record in Crops first.', 'આ જમીન માટે પાક નોંધાયેલ નથી. પહેલાં પાક વિભાગમાં પાક ઉમેરો.', 'इस भूमि के लिए कोई फसल दर्ज नहीं है। पहले फसल अनुभाग में फसल जोड़ें।'],
  ['Optional NPK values should come from a recent soil report in kg/ha. Leave blank if unavailable.', 'વૈકલ્પિક NPK મૂલ્યો તાજેતરના જમીન પરીક્ષણ અહેવાલમાંથી kg/haમાં દાખલ કરો. ઉપલબ્ધ ન હોય તો ખાલી રાખો.', 'वैकल्पिक NPK मान हाल की मिट्टी जाँच रिपोर्ट से kg/ha में भरें। उपलब्ध न हों तो खाली छोड़ें।'],
  ['Nitrogen (N, kg/ha)', 'નાઇટ્રોજન (N, kg/ha)', 'नाइट्रोजन (N, kg/ha)'],
  ['Phosphorus (P, kg/ha)', 'ફોસ્ફરસ (P, kg/ha)', 'फॉस्फोरस (P, kg/ha)'],
  ['Potassium (K, kg/ha)', 'પોટેશિયમ (K, kg/ha)', 'पोटैशियम (K, kg/ha)'],
  ['Fertilizer guidance', 'ખાતર માર્ગદર્શન', 'उर्वरक मार्गदर्शन'],
  ['Choose land and crop, then submit soil details to see guidance.', 'માર્ગદર્શન જોવા જમીન અને પાક પસંદ કરીને જમીનની વિગતો મોકલો.', 'मार्गदर्शन देखने के लिए भूमि और फसल चुनकर मिट्टी का विवरण भेजें।'],
  ['Reported nutrient status', 'અહેવાલ મુજબ પોષક તત્ત્વોની સ્થિતિ', 'रिपोर्ट के अनुसार पोषक तत्वों की स्थिति'],
  ['Recommendations', 'ભલામણો', 'सुझाव'],
  ['below demo benchmark', 'નમૂનાના માપદંડથી ઓછું', 'डेमो मानक से कम'],
  ['above demo benchmark', 'નમૂનાના માપદંડથી વધુ', 'डेमो मानक से अधिक'],
  ['within demo benchmark', 'નમૂનાના માપદંડની અંદર', 'डेमो मानक के भीतर'],
  ['not provided', 'આપેલ નથી', 'नहीं दिया गया'],
  ['Preparing recommendation…', 'ભલામણ તૈયાર થઈ રહી છે…', 'सुझाव तैयार किया जा रहा है…'],
  ['Recommend fertilizer', 'ખાતરની ભલામણ મેળવો', 'उर्वरक सुझाव पाएँ'],
  ['Previous', 'પાછળ', 'पिछला'],
  ['Next', 'આગળ', 'अगला'],
  ['Loading activities…', 'પ્રવૃત્તિઓ લોડ થઈ રહી છે…', 'गतिविधियाँ लोड हो रही हैं…'],
  ['No activities scheduled this month.', 'આ મહિને કોઈ પ્રવૃત્તિ નિર્ધારિત નથી.', 'इस महीने कोई गतिविधि निर्धारित नहीं है।'],
  ['Add a land record before scheduling an activity.', 'પ્રવૃત્તિ નક્કી કરતાં પહેલાં જમીનનો રેકોર્ડ ઉમેરો.', 'गतिविधि तय करने से पहले भूमि रिकॉर्ड जोड़ें।'],
  ['Activity name', 'પ્રવૃત્તિનું નામ', 'गतिविधि का नाम'],
  ['e.g. Irrigation, fertilizer application', 'દા.ત. સિંચાઈ, ખાતરનો ઉપયોગ', 'जैसे सिंचाई, उर्वरक डालना'],
  ['Date', 'તારીખ', 'तारीख'],
  ['Time', 'સમય', 'समय'],
  ['Description', 'વર્ણન', 'विवरण'],
  ['Scheduled activities will appear here.', 'નિર્ધારિત પ્રવૃત્તિઓ અહીં દેખાશે.', 'निर्धारित गतिविधियाँ यहाँ दिखाई देंगी।'],
  ['Mark complete', 'પૂર્ણ તરીકે ચિહ્નિત કરો', 'पूरा चिह्नित करें'],
  ['Undo complete', 'પૂર્ણતાનું ચિહ્ન દૂર કરો', 'पूर्णता हटाएँ'],
  ['Schedule activity', 'પ્રવૃત્તિ નિર્ધારિત કરો', 'गतिविधि निर्धारित करें'],
  ['Update farming activity', 'ખેતીની પ્રવૃત્તિ સુધારો', 'खेती गतिविधि अपडेट करें'],
  ['Schedule an activity', 'પ્રવૃત્તિનું આયોજન કરો', 'गतिविधि तय करें'],
  ['Save changes', 'ફેરફારો સાચવો', 'बदलाव सहेजें'],
  ['Cancel edit', 'ફેરફાર રદ કરો', 'संपादन रद्द करें'],
  ['Activities this month', 'આ મહિનાની પ્રવૃત્તિઓ', 'इस महीने की गतिविधियाँ'],
  ['Loading farm records…', 'ખેતીના રેકોર્ડ લોડ થઈ રહ્યા છે…', 'खेत के रिकॉर्ड लोड हो रहे हैं…'],
  ['Crop suitability demo', 'પાક યોગ્યતા ડેમો', 'फसल उपयुक्तता डेमो'],
  ['Choose a farmer and land. The latest saved weather observation for the farmer’s village (or district) is selected automatically.', 'ખેડૂત અને જમીન પસંદ કરો. ગામ (અથવા જિલ્લા)નું તાજેતરનું સાચવેલું હવામાન આપમેળે પસંદ થશે.', 'किसान और भूमि चुनें। गाँव (या ज़िले) का नवीनतम सहेजा मौसम अपने आप चुना जाएगा।'],
  ['This demo uses one saved weather observation, not seasonal rainfall data. Treat its crop suggestion as educational, not agronomic advice.', 'આ ડેમો એક સાચવેલા હવામાન નિરીક્ષણનો ઉપયોગ કરે છે, મોસમી વરસાદના આંકડાનો નહીં. સૂચન માત્ર શૈક્ષણિક છે.', 'यह डेमो एक सहेजे मौसम अवलोकन का उपयोग करता है, मौसमी वर्षा डेटा का नहीं। सुझाव केवल शैक्षिक है।'],
  ['Soil pH', 'જમીનનું pH', 'मिट्टी का pH'],
  ['Add a soil-test pH to this land record before generating a recommendation.', 'ભલામણ પહેલાં આ જમીનના રેકોર્ડમાં જમીન પરીક્ષણનું pH ઉમેરો.', 'सुझाव से पहले इस भूमि रिकॉर्ड में मिट्टी जाँच का pH जोड़ें।'],
  ['Saved weather', 'સાચવેલું હવામાન', 'सहेजा मौसम'],
  ['No matching saved weather', 'મેળ ખાતું સાચવેલું હવામાન નથી', 'मिलता-जुलता सहेजा मौसम नहीं है'],
  ['Temperature', 'તાપમાન', 'तापमान'],
  ['Humidity', 'ભેજ', 'आर्द्रता'],
  ['Rainfall', 'વરસાદ', 'वर्षा'],
  ['No saved weather matches this farmer’s village or district. Add an observation in Weather first.', 'આ ખેડૂતના ગામ કે જિલ્લા માટે હવામાન નોંધ નથી. પહેલાં હવામાન વિભાગમાં નોંધ ઉમેરો.', 'इस किसान के गाँव या ज़िले के लिए मौसम रिकॉर्ड नहीं है। पहले मौसम अनुभाग में अवलोकन जोड़ें।'],
  ['DEMO RECOMMENDATION', 'ડેમો ભલામણ', 'डेमो सुझाव'],
  ['Add land record', 'જમીનનો રેકોર્ડ ઉમેરો', 'भूमि रिकॉर्ड जोड़ें'],
  ['Register a farmer before adding land.', 'જમીન ઉમેરતાં પહેલાં ખેડૂતની નોંધણી કરો.', 'भूमि जोड़ने से पहले किसान पंजीकृत करें।'],
  ['Land name', 'જમીનનું નામ', 'भूमि का नाम'],
  ['Area (acres)', 'ક્ષેત્રફળ (એકર)', 'क्षेत्रफल (एकड़)'],
  ['Soil type', 'જમીનનો પ્રકાર', 'मिट्टी का प्रकार'],
  ['Irrigation source', 'સિંચાઈનો સ્ત્રોત', 'सिंचाई का स्रोत'],
  ['Save land', 'જમીન સાચવો', 'भूमि सहेजें'],
  ['Update land', 'જમીન સુધારો', 'भूमि अपडेट करें'],
  ['Land records', 'જમીનના રેકોર્ડ', 'भूमि रिकॉर्ड'],
  ['No land records yet.', 'હજુ જમીનનો રેકોર્ડ નથી.', 'अभी भूमि रिकॉर्ड नहीं है।'],
  ['Add crop record', 'પાકનો રેકોર્ડ ઉમેરો', 'फसल रिकॉर्ड जोड़ें'],
  ['Register a farmer before adding crops.', 'પાક ઉમેરતાં પહેલાં ખેડૂતની નોંધણી કરો.', 'फसल जोड़ने से पहले किसान पंजीकृत करें।'],
  ['Crop name', 'પાકનું નામ', 'फसल का नाम'],
  ['Sowing date', 'વાવણીની તારીખ', 'बुवाई की तारीख'],
  ['Expected harvest date', 'અંદાજિત લણણીની તારીખ', 'अनुमानित कटाई की तारीख'],
  ['Status', 'સ્થિતિ', 'स्थिति'],
  ['Planned', 'આયોજિત', 'नियोजित'],
  ['Growing', 'વિકાસશીલ', 'बढ़ रही है'],
  ['Harvested', 'લણણી થઈ', 'कटाई हो चुकी'],
  ['Notes', 'નોંધો', 'टिप्पणियाँ'],
  ['Save crop', 'પાક સાચવો', 'फसल सहेजें'],
  ['Update crop', 'પાક સુધારો', 'फसल अपडेट करें'],
  ['Crop records', 'પાકના રેકોર્ડ', 'फसल रिकॉर्ड'],
  ['No crop records yet.', 'હજુ પાકનો રેકોર્ડ નથી.', 'अभी फसल रिकॉर्ड नहीं है।'],
  ['Add land for this farmer before recording a crop.', 'પાક નોંધતાં પહેલાં આ ખેડૂત માટે જમીન ઉમેરો.', 'फसल दर्ज करने से पहले इस किसान के लिए भूमि जोड़ें।'],
  ['Add finance entry', 'નાણાકીય નોંધ ઉમેરો', 'वित्त प्रविष्टि जोड़ें'],
  ['Register a farmer before adding finance entries.', 'નાણાકીય નોંધ ઉમેરતાં પહેલાં ખેડૂતની નોંધણી કરો.', 'वित्त प्रविष्टि जोड़ने से पहले किसान पंजीकृत करें।'],
  ['Land (optional)', 'જમીન (વૈકલ્પિક)', 'भूमि (वैकल्पिक)'],
  ['Crop (optional)', 'પાક (વૈકલ્પિક)', 'फसल (वैकल्पिक)'],
  ['Not linked to land', 'જમીન સાથે જોડાયેલ નથી', 'भूमि से जुड़ा नहीं'],
  ['Not linked to crop', 'પાક સાથે જોડાયેલ નથી', 'फसल से जुड़ा नहीं'],
  ['Type', 'પ્રકાર', 'प्रकार'],
  ['Expense', 'ખર્ચ', 'खर्च'],
  ['Income', 'આવક', 'आय'],
  ['Category', 'શ્રેણી', 'श्रेणी'],
  ['Amount (₹)', 'રકમ (₹)', 'राशि (₹)'],
  ['Finance entries', 'નાણાકીય નોંધો', 'वित्त प्रविष्टियाँ'],
  ['No finance entries yet.', 'હજુ નાણાકીય નોંધ નથી.', 'अभी वित्त प्रविष्टियाँ नहीं हैं।'],
  ['Crop results', 'પાકના પરિણામો', 'फसल परिणाम'],
  ['Profit/loss = income − crop-linked expenses. ROI = profit/loss ÷ crop-linked expenses × 100. Land-only expenses are not allocated.', 'નફો/નુકસાન = આવક − પાક સાથે જોડાયેલ ખર્ચ. ROI = નફો/નુકસાન ÷ પાક ખર્ચ × 100. માત્ર જમીનના ખર્ચની ફાળવણી થતી નથી.', 'लाभ/हानि = आय − फसल से जुड़े खर्च। ROI = लाभ/हानि ÷ फसल खर्च × 100। केवल भूमि के खर्च आवंटित नहीं होते।'],
  ['Add weather observation', 'હવામાન નિરીક્ષણ ઉમેરો', 'मौसम अवलोकन जोड़ें'],
  ['Location', 'સ્થળ', 'स्थान'],
  ['Source', 'સ્ત્રોત', 'स्रोत'],
  ['Weather observations', 'હવામાન નિરીક્ષણો', 'मौसम अवलोकन'],
  ['No weather observations yet.', 'હજુ હવામાન નિરીક્ષણ નથી.', 'अभी मौसम अवलोकन नहीं हैं।'],
  ['Add market price', 'બજાર ભાવ ઉમેરો', 'बाज़ार भाव जोड़ें'],
  ['Market', 'બજાર', 'बाज़ार'],
  ['Price (₹ / quintal)', 'ભાવ (₹ / ક્વિન્ટલ)', 'भाव (₹ / क्विंटल)'],
  ['Market prices', 'બજાર ભાવ', 'बाज़ार भाव'],
  ['No market prices yet.', 'હજુ બજાર ભાવ નથી.', 'अभी बाज़ार भाव नहीं हैं।'],
  ['Loading…', 'લોડ થઈ રહ્યું છે…', 'लोड हो रहा है…'],
  ['Save entry', 'નોંધ સાચવો', 'प्रविष्टि सहेजें'],
  ['Update entry', 'નોંધ સુધારો', 'प्रविष्टि अपडेट करें'],
  ['Save observation', 'નિરીક્ષણ સાચવો', 'अवलोकन सहेजें'],
  ['Update observation', 'નિરીક્ષણ સુધારો', 'अवलोकन अपडेट करें'],
  ['Save market price', 'બજાર ભાવ સાચવો', 'बाज़ार भाव सहेजें'],
  ['Update market price', 'બજાર ભાવ સુધારો', 'बाज़ार भाव अपडेट करें'],
  ['● SYSTEM OVERVIEW', '● સિસ્ટમની ઝાંખી', '● सिस्टम का अवलोकन'],
  ['This cannot be undone.', 'આ પાછું ફેરવી શકાશે નહીં.', 'इसे वापस नहीं किया जा सकता।'],
  ['Weather observations are shared reference data maintained by an administrator.', 'હવામાનના નિરીક્ષણો સંચાલક દ્વારા જાળવવામાં આવતા સહિયારા સંદર્ભ ડેટા છે.', 'मौसम अवलोकन व्यवस्थापक द्वारा रखे गए साझा संदर्भ डेटा हैं।'],
  ['Enter locally observed weather. Live weather feeds are not connected.', 'સ્થાનિક હવામાનનું નિરીક્ષણ દાખલ કરો. લાઇવ હવામાન ફીડ જોડાયેલ નથી.', 'स्थानीय मौसम अवलोकन दर्ज करें। लाइव मौसम फ़ीड जुड़ी नहीं है।'],
  ['Market prices are shared reference data maintained by an administrator.', 'બજાર ભાવ સંચાલક દ્વારા જાળવવામાં આવતો સહિયારો સંદર્ભ ડેટા છે.', 'बाज़ार भाव व्यवस्थापक द्वारा रखा गया साझा संदर्भ डेटा है।'],
  ['Enter market prices manually. Live market feeds are not connected.', 'બજાર ભાવ જાતે દાખલ કરો. લાઇવ બજાર ફીડ જોડાયેલ નથી.', 'बाज़ार भाव मैन्युअल रूप से दर्ज करें। लाइव बाज़ार फ़ीड जुड़ी नहीं है।'],
  ['The selected land no longer exists. The land list has been refreshed; choose an existing land and try again.', 'પસંદ કરેલી જમીન હવે ઉપલબ્ધ નથી. જમીનની યાદી ફરી લોડ થઈ છે; હાલની જમીન પસંદ કરીને ફરી પ્રયાસ કરો.', 'चुनी गई भूमि अब मौजूद नहीं है। भूमि सूची रीफ़्रेश हो गई है; मौजूदा भूमि चुनकर फिर प्रयास करें।'],
  ['Generating…', 'તૈયાર થઈ રહ્યું છે…', 'तैयार किया जा रहा है…'],
  ['Generate crop recommendation', 'પાકની ભલામણ બનાવો', 'फसल सुझाव बनाएँ'],
  ['Add weather observation', 'હવામાન નિરીક્ષણ ઉમેરો', 'मौसम अवलोकन जोड़ें'],
  ['Add market price', 'બજાર ભાવ ઉમેરો', 'बाज़ार भाव जोड़ें'],
  ['Save crop', 'પાક સાચવો', 'फसल सहेजें'],
  ['Update crop', 'પાક સુધારો', 'फसल अपडेट करें'],
  ['Save entry', 'નોંધ સાચવો', 'प्रविष्टि सहेजें'],
  ['Update entry', 'નોંધ સુધારો', 'प्रविष्टि अपडेट करें'],
  ['Save observation', 'નિરીક્ષણ સાચવો', 'अवलोकन सहेजें'],
  ['Update observation', 'નિરીક્ષણ સુધારો', 'अवलोकन अपडेट करें'],
  ['Save land', 'જમીન સાચવો', 'भूमि सहेजें'],
  ['Update land', 'જમીન સુધારો', 'भूमि अपडेट करें'],
  ['Not linked to land', 'જમીન સાથે જોડાયેલ નથી', 'भूमि से जुड़ा नहीं'],
  ['Not linked to crop', 'પાક સાથે જોડાયેલ નથી', 'फसल से जुड़ा नहीं'],
  ['Crop', 'પાક', 'फसल'],
  ['Farmer', 'ખેડૂત', 'किसान'],
  ['Area', 'ક્ષેત્રફળ', 'क्षेत्रफल'],
  ['Soil / pH', 'જમીન / pH', 'मिट्टी / pH'],
  ['Dates', 'તારીખો', 'तारीखें'],
  ['Type / category', 'પ્રકાર / શ્રેણી', 'प्रकार / श्रेणी'],
  ['Land / crop', 'જમીન / પાક', 'भूमि / फसल'],
  ['Amount', 'રકમ', 'राशि'],
  ['ROI', 'ROI', 'ROI'],
  ['Date / location', 'તારીખ / સ્થળ', 'तारीख / स्थान'],
  ['Price', 'ભાવ', 'भाव'],
  ['Rice', 'ડાંગર', 'धान'],
  ['Wheat', 'ઘઉં', 'गेहूँ'],
  ['Maize', 'મકાઈ', 'मक्का'],
  ['Tomato', 'ટમેટાં', 'टमाटर'],
  ['Potato', 'બટાકા', 'आलू'],
  ['Cotton', 'કપાસ', 'कपास'],
  ['Other', 'અન્ય', 'अन्य'],
  ['Sun', 'રવિ', 'रवि'],
  ['Mon', 'સોમ', 'सोम'],
  ['Tue', 'મંગળ', 'मंगल'],
  ['Wed', 'બુધ', 'बुध'],
  ['Thu', 'ગુરુ', 'गुरु'],
  ['Fri', 'શુક્ર', 'शुक्र'],
  ['Sat', 'શનિ', 'शनि'],
].map(([english, gujarati, hindi]) => [english, { gu: gujarati, hi: hindi }]));

const I18nContext = createContext(null);

function getSavedLanguage() {
  const savedLanguage = window.localStorage.getItem(LANGUAGE_KEY);
  return languages.includes(savedLanguage) ? savedLanguage : 'en';
}

function translateNode(node, translate) {
  if (typeof node === 'string') {
    const leading = node.match(/^\s*/)?.[0] || '';
    const trailing = node.match(/\s*$/)?.[0] || '';
    const text = node.slice(leading.length, node.length - trailing.length);
    return text ? `${leading}${translate(text)}${trailing}` : node;
  }
  if (!React.isValidElement(node)) return node;
  if (typeof node.type !== 'string' && node.type !== React.Fragment) return node;

  const props = {};
  for (const property of ['alt', 'aria-label', 'placeholder', 'title']) {
    if (typeof node.props[property] === 'string') {
      props[property] = translate(node.props[property]);
    }
  }
  const children = React.Children.map(node.props.children, child => translateNode(child, translate));
  return React.cloneElement(node, props, children);
}

export function I18nProvider({ children }) {
  const [language, setLanguageState] = useState(getSavedLanguage);
  const setLanguage = value => {
    if (!languages.includes(value)) return;
    window.localStorage.setItem(LANGUAGE_KEY, value);
    setLanguageState(value);
  };
  const t = text => translations[text]?.[language] || text;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo(() => ({ language, setLanguage, t }), [language]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used within I18nProvider.');
  return context;
}

export function Localized({ children }) {
  const { t } = useI18n();
  return <>{translateNode(children, t)}</>;
}

export function LanguageSelect() {
  const { language, setLanguage, t } = useI18n();
  return (
    <label className="language-control">
      <span>{t('Language')}</span>
      <select aria-label={t('Language')} value={language} onChange={event => setLanguage(event.target.value)}>
        <option value="en">English</option>
        <option value="gu">ગુજરાતી</option>
        <option value="hi">हिन्दी</option>
      </select>
    </label>
  );
}
